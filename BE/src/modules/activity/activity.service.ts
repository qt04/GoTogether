import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Activity } from './entities/activity.entity';
import { ActivityMember } from './entities/activity-member.entity';
import { TripMember } from '../trip/entities/trip-member.entity';
import { TripMemberStatus } from '../trip/enum/trip-member-status.enum';
import { CreateActivityDto } from './dto/create-activity.dto';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { TripRulesService } from '../trip/trip-rule.service';
import { Trip } from '../trip/entities/trip.entity';

@Injectable()
export class ActivityService {
  constructor(
    @InjectRepository(Activity)
    private activityRepository: Repository<Activity>,
    @InjectRepository(ActivityMember)
    private activityMemberRepository: Repository<ActivityMember>,
    @InjectRepository(TripMember)
    private tripMemberRepository: Repository<TripMember>,
    @InjectRepository(Trip)
    private tripRepository: Repository<Trip>,
    private tripRules: TripRulesService,
  ) {}

  async create(createActivityDto: CreateActivityDto, userId: string): Promise<Activity> {
    const trip = await this.tripRepository.findOne({ where: { tripId: createActivityDto.tripId } });
    if (!trip) throw new NotFoundException('Trip not found');
    const tripMember = await this.tripMemberRepository.findOne({
      where: { 
        tripId: createActivityDto.tripId, 
        userId: userId,
        status: TripMemberStatus.ACCEPTED 
      },
    });

    if (!tripMember) {
      throw new ForbiddenException('You are not a member of this trip');
    }
    await this.tripRules.ensureTripNotLocked(trip);

    const activity = this.activityRepository.create({
      ...createActivityDto,
      created_by: userId,
      isLocked: false,
    });

    const savedActivity = await this.activityRepository.save(activity);

    // Determine which users to enroll
    let usersToEnroll: string[] = [];
    
    if (createActivityDto.enrolledUserIds && createActivityDto.enrolledUserIds.length > 0) {
      // If specific users are provided, use them
      usersToEnroll = createActivityDto.enrolledUserIds;
    } else {
      // If not provided or empty, auto-enroll ALL accepted trip members
      const acceptedTripMembers = await this.tripMemberRepository.find({
        where: { tripId: createActivityDto.tripId, status: TripMemberStatus.ACCEPTED },
      });
      usersToEnroll = acceptedTripMembers.map(tm => tm.userId);
    }

    // Enroll the selected users
    for (const userIdToEnroll of usersToEnroll) {
      const exists = await this.activityMemberRepository.findOne({
        where: { activityId: savedActivity.activityId, userId: userIdToEnroll },
      });

      if (!exists) {
        const member = this.activityMemberRepository.create({
          activityId: savedActivity.activityId,
          userId: userIdToEnroll,
        });
        await this.activityMemberRepository.save(member);
      }
    }

    // Reload activity with participants populated
    const activityWithParticipants = await this.activityRepository
      .createQueryBuilder('activity')
      .leftJoinAndSelect('activity.creator', 'creator')
      .leftJoinAndSelect('activity.participants', 'participants')
      .leftJoinAndSelect('participants.user', 'participantUser')
      .where('activity.activityId = :activityId', { activityId: savedActivity.activityId })
      .getOne();

    return activityWithParticipants || savedActivity;
  }

  async findByTrip(tripId: string, userId: string): Promise<Activity[]> {
    const tripMember = await this.tripMemberRepository.findOne({
      where: { tripId: tripId, userId: userId, status: TripMemberStatus.ACCEPTED },
    });

    if (!tripMember) {
      throw new ForbiddenException('You are not a member of this trip');
    }

    return this.activityRepository
      .createQueryBuilder('activity')
      .leftJoinAndSelect('activity.creator', 'creator')
      .leftJoinAndSelect('activity.participants', 'participants')
      .leftJoinAndSelect('participants.user', 'participantUser')
      .where('activity.tripId = :tripId', { tripId })
      .orderBy('activity.start_time', 'ASC')
      .getMany();
  }

  async findOne(id: string, userId: string): Promise<Activity> {
    const activity = await this.activityRepository
      .createQueryBuilder('activity')
      .leftJoinAndSelect('activity.creator', 'creator')
      .leftJoinAndSelect('activity.participants', 'participants')
      .leftJoinAndSelect('participants.user', 'participantUser')
      .leftJoinAndSelect('activity.trip', 'trip')
      .where('activity.activityId = :id', { id })
      .getOne();

    if (!activity) {
      throw new NotFoundException('Activity not found');
    }

    const tripMember = await this.tripMemberRepository.findOne({
      where: { 
        tripId: activity.tripId, 
        userId: userId, 
        status: TripMemberStatus.ACCEPTED 
      },
    });

    if (!tripMember) {
      throw new ForbiddenException('You are not a member of this trip');
    }

    return activity;
  }

  async joinActivity(activityId: string, userId: string): Promise<ActivityMember> {
    const activity = await this.findOne(activityId, userId);
    const trip = await this.tripRepository.findOne({ where: { tripId: activity.tripId } });
    if (!trip) throw new NotFoundException('Trip not found');

    if (activity.isLocked) {
      throw new ForbiddenException('Cannot join a locked activity');
    }
    await this.tripRules.ensureTripNotLocked(trip);

    let activityMember = await this.activityMemberRepository.findOne({
      where: { activityId, userId },
    });

    if (activityMember) {
      throw new Error('ALREADY_JOINED');
    }

    activityMember = this.activityMemberRepository.create({
      activityId,
      userId,
    });
    
    return this.activityMemberRepository.save(activityMember);
  }

  async leaveActivity(activityId: string, userId: string): Promise<void> {
    const activity = await this.findOne(activityId, userId);
    const trip = await this.tripRepository.findOne({ where: { tripId: activity.tripId } });
    if (!trip) throw new NotFoundException('Trip not found');

    if (activity.isLocked) {
      throw new ForbiddenException('Cannot leave a locked activity. The activity has started or has been finalized.');
    }
    await this.tripRules.ensureTripNotLocked(trip);

    const activityMember = await this.activityMemberRepository.findOne({
      where: { activityId, userId },
    });

    if (!activityMember) {
      throw new NotFoundException('You are not a participant of this activity');
    }

    await this.activityMemberRepository.remove(activityMember);
  }

  async lockActivity(activityId: string, userId: string): Promise<Activity> {
    const activity = await this.findOne(activityId, userId);
    const trip = await this.tripRepository.findOne({ where: { tripId: activity.tripId } });
    if (!trip) throw new NotFoundException('Trip not found');

    if (activity.created_by !== userId) {
      throw new ForbiddenException('Only the activity creator can lock this activity');
    }
    await this.tripRules.ensureTripNotLocked(trip);

    if (activity.isLocked) {
      throw new ForbiddenException('Activity is already locked');
    }

    await this.activityRepository.update(activityId, {
      isLocked: true,
      lockedAt: new Date(),
    });

    return this.findOne(activityId, userId);
  }

  async update(id: string, updateActivityDto: UpdateActivityDto, userId: string): Promise<Activity> {
    const activity = await this.findOne(id, userId);
    const trip = await this.tripRepository.findOne({ where: { tripId: activity.tripId } });
    if (!trip) throw new NotFoundException('Trip not found');
    
    if (activity.created_by !== userId) {
      throw new ForbiddenException('Only the activity creator can update this activity');
    }
    await this.tripRules.ensureTripNotLocked(trip);

    await this.activityRepository.update(id, updateActivityDto);
    return this.findOne(id, userId);
  }

  async remove(id: string, userId: string): Promise<void> {
    const activity = await this.findOne(id, userId);
    const trip = await this.tripRepository.findOne({ where: { tripId: activity.tripId } });
    if (!trip) throw new NotFoundException('Trip not found');
    
    if (activity.created_by !== userId) {
      throw new ForbiddenException('Only the activity creator can delete this activity');
    }
    await this.tripRules.ensureTripNotLocked(trip);

    await this.activityRepository.remove(activity);
  }

  async getMyActivities(userId: string): Promise<Activity[]> {
    return this.activityRepository
      .createQueryBuilder('activity')
      .innerJoin('activity.participants', 'participant', 'participant.userId = :userId', { 
        userId,
      })
      .leftJoinAndSelect('activity.creator', 'creator')
      .leftJoinAndSelect('activity.trip', 'trip')
      .leftJoinAndSelect('activity.participants', 'allParticipants')
      .leftJoinAndSelect('allParticipants.user', 'participantUser')
      .orderBy('activity.start_time', 'ASC')
      .getMany();
  }
}
