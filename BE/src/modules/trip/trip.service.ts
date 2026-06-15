import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Trip } from './entities/trip.entity';
import { TripStatus } from './enum/trip-status.enum';
import { TripMember } from './entities/trip-member.entity';
import { TripMemberRole } from './enum/trip-member-role.enum';
import { TripMemberStatus } from './enum/trip-member-status.enum';
import { CreateTripDto } from './dto/create-trip.dto';
import { UpdateTripDto } from './dto/update-trip.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { User } from '../user/entities/user.entity';
import { EmailService } from '../user/services/email.service';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../notification/enum/notification-type.enum';
import { NotificationQueueService } from '../notification/services/notification-queue.service';
import { TripRulesService } from './trip-rule.service';
import { R2StorageService } from '../user/services/r2-storage.service';

@Injectable()
export class TripService {
  constructor(
    @InjectRepository(Trip)
    private tripRepository: Repository<Trip>,
    @InjectRepository(TripMember)
    private tripMemberRepository: Repository<TripMember>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private emailService: EmailService,
    private notificationService: NotificationService,
    private notificationQueueService: NotificationQueueService,
    private tripRules: TripRulesService,
    private readonly r2StorageService: R2StorageService,
  ) {}

  async create(createTripDto: CreateTripDto, userId: string, image?: Express.Multer.File): Promise<Trip> {
    let imageUrl: string | undefined = undefined;

    if (image) {
      imageUrl = await this.r2StorageService.uploadFile(image, 'trip-images');
    }

    const trip = this.tripRepository.create({
      ...createTripDto,
      created_by: userId,
      status: TripStatus.PLANNING,
      ...(imageUrl && { image: imageUrl }),
    });

    const savedTrip = await this.tripRepository.save(trip);

    const tripMember = this.tripMemberRepository.create({
      tripId: savedTrip.tripId,
      userId: userId,
      role: TripMemberRole.CREATOR,
      status: TripMemberStatus.ACCEPTED,
    });
    await this.tripMemberRepository.save(tripMember);

    return savedTrip;
  }

  async findUserTrips(userId: string): Promise<Trip[]> {
    const trips = await this.tripRepository
      .createQueryBuilder('trip')
      .innerJoin(
        'trip.members',
        'member',
        'member.userId = :userId AND member.status = :status',
        {
          userId,
          status: TripMemberStatus.ACCEPTED,
        },
      )
      .leftJoinAndSelect('trip.creator', 'creator')
      .leftJoinAndSelect('trip.members', 'allMembers')
      .leftJoinAndSelect('allMembers.user', 'memberUser')
      .orderBy('trip.created_at', 'DESC')
      .getMany();

    return trips;
  }

  async findUserTrip(tripId: string, userId: string): Promise<Trip> {
    const trip = await this.tripRepository
      .createQueryBuilder('trip')
      .leftJoinAndSelect('trip.creator', 'creator')
      .leftJoinAndSelect('trip.members', 'members')
      .leftJoinAndSelect('members.user', 'memberUser')
      .where('trip.tripId = :tripId', { tripId })
      .getOne();

    if (!trip) {
      throw new NotFoundException('Trip not found');
    }

    const isMember = trip.members.some(
      (member) =>
        member.userId === userId && member.status === TripMemberStatus.ACCEPTED,
    );

    if (!isMember) {
      throw new ForbiddenException('You are not a member of this trip');
    }

    return trip;
  }

  async findOne(tripId: string, userId: string): Promise<Trip> {
    return this.findUserTrip(tripId, userId);
  }

  async update(tripId: string, updateTripDto: UpdateTripDto, userId: string,image?: Express.Multer.File): Promise<Trip> {
    const trip = await this.findUserTrip(tripId, userId);

    this.tripRules.ensureTripNotLocked(trip);

    const userMembership = trip.members.find((member) => member.userId === userId);
    if (!userMembership || userMembership.role !== TripMemberRole.CREATOR) {
      throw new ForbiddenException('Only trip creator can edit this trip');
    }

    // Handle image upload if provided
    let imageUrl: string | undefined = undefined;
    if (image) {
      // Delete old image if exists
      if (trip.image) {
        await this.r2StorageService.deleteFile(trip.image);
      }
      // Upload new image
      imageUrl = await this.r2StorageService.uploadFile(image, 'trip-images');
    }

    // Build update data
    const updateData: Partial<Trip> = {};
    if (updateTripDto.name !== undefined) updateData.name = updateTripDto.name;
    if (updateTripDto.description !== undefined) updateData.description = updateTripDto.description;
    if (updateTripDto.start_date !== undefined) updateData.start_date = new Date(updateTripDto.start_date);
    if (updateTripDto.end_date !== undefined) updateData.end_date = new Date(updateTripDto.end_date);
    if (updateTripDto.location !== undefined) updateData.location = updateTripDto.location;
    if (updateTripDto.budget !== undefined) updateData.budget = updateTripDto.budget;
    if (updateTripDto.status !== undefined) updateData.status = updateTripDto.status;
    if (imageUrl) updateData.image = imageUrl;

    await this.tripRepository.update(tripId, updateData);

    return this.findUserTrip(tripId, userId);
  }

  async deleteTrip(
    tripId: string,
    userId: string,
  ): Promise<{ message: string }> {
    const trip = await this.findUserTrip(tripId, userId);

    // Only creator can delete trip
    const userMembership = trip.members.find(
      (member) => member.userId === userId,
    );
    if (!userMembership || userMembership.role !== TripMemberRole.CREATOR) {
      throw new ForbiddenException('Only trip creator can delete this trip');
    }

    await this.tripRepository.remove(trip);
    return { message: 'Trip deleted successfully' };
  }

  async inviteMember(
    tripId: string,
    inviteMemberDto: InviteMemberDto,
    inviterId: string,
  ): Promise<TripMember> {
    // Verify trip exists and user has permission
    const trip = await this.findUserTrip(tripId, inviterId);
    
    this.tripRules.ensureTripNotLocked(trip);


    const inviterMembership = trip.members.find(
      (member) => member.userId === inviterId,
    );
    if (
      !inviterMembership ||
      inviterMembership.role !== TripMemberRole.CREATOR
    ) {
      throw new ForbiddenException('Only trip creator can invite members');
    }

    // Find user by email
    const userToInvite = await this.userRepository.findOne({
      where: { email: inviteMemberDto.email },
    });

    if (!userToInvite) {
      throw new NotFoundException('User with this email not found');
    }

    // Check if user is already a member
    const existingMember = await this.tripMemberRepository.findOne({
      where: {
        tripId: tripId,
        userId: userToInvite.userId,
      },
    });

    if (existingMember) {
      if (existingMember.status === TripMemberStatus.ACCEPTED) {
        throw new ConflictException('User is already a member of this trip');
      } else if (existingMember.status === TripMemberStatus.PENDING) {
        throw new ConflictException('User already has a pending invitation');
      }
    }

    // Create invitation
    const tripMember = this.tripMemberRepository.create({
      tripId: tripId,
      userId: userToInvite.userId,
      role: TripMemberRole.MEMBER,
      status: TripMemberStatus.PENDING,
    });

    const savedMember = await this.tripMemberRepository.save(tripMember);

    // Get inviter details
    const inviter = await this.userRepository.findOne({
      where: { userId: inviterId },
    });

    // Queue email and notification jobs (non-blocking)
    if (inviter) {
      const inviterName = inviter.username || inviter.email;

      // Queue email job
      this.notificationQueueService
        .sendEmailJob({
          email: userToInvite.email,
          tripName: trip.name,
          inviterName,
        })
        .catch((error) => console.error('Failed to queue email job:', error));

      // Create notification in DB
      try {
        await this.notificationService.create({
          userId: userToInvite.userId,
          type: NotificationType.TRIP_INVITATION,
          title: 'Trip Invitation',
          message: `${inviterName} invited you to join "${trip.name}"`,
          metadata: {
            tripId: trip.tripId,
            tripName: trip.name,
            inviterId: inviter.userId,
            inviterName,
          },
        });
      } catch (error) {
        console.error('Failed to create notification:', error);
      }
    }

    return savedMember;
  }

  async acceptInvitation(tripId: string, userId: string): Promise<TripMember> {
    // Find the invitation
    const invitation = await this.tripMemberRepository.findOne({
      where: {
        tripId,
        userId,
        status: TripMemberStatus.PENDING,
      },
      relations: ['trip'],
    });

    if (!invitation) {
      throw new NotFoundException(
        'No pending invitation found for this trip',
      );
    }

    // Update status to ACCEPTED
    invitation.status = TripMemberStatus.ACCEPTED;
    const acceptedMember = await this.tripMemberRepository.save(invitation);

    // Notify trip creator
    const trip = await this.tripRepository.findOne({
      where: { tripId },
      relations: ['creator'],
    });

    const acceptedUser = await this.userRepository.findOne({
      where: { userId },
    });

    if (trip && acceptedUser) {
      try {
        await this.notificationService.create({
          userId: trip.created_by,
          type: NotificationType.MEMBER_JOINED,
          title: 'Member Joined Trip',
          message: `${acceptedUser.username || acceptedUser.email} accepted your invitation to "${trip.name}"`,
          metadata: {
            tripId: trip.tripId,
            tripName: trip.name,
            memberId: userId,
            memberName: acceptedUser.username || acceptedUser.email,
          },
        });
      } catch (error) {
        console.error('Failed to create notification:', error);
      }
    }

    return acceptedMember;
  }

  async declineInvitation(tripId: string, userId: string): Promise<void> {
    // Find the invitation
    const invitation = await this.tripMemberRepository.findOne({
      where: {
        tripId,
        userId,
        status: TripMemberStatus.PENDING,
      },
    });

    if (!invitation) {
      throw new NotFoundException(
        'No pending invitation found for this trip',
      );
    }

    // Remove the invitation
    await this.tripMemberRepository.remove(invitation);
  }

  async getPendingInvitations(userId: string): Promise<Trip[]> {
    const invitations = await this.tripRepository
      .createQueryBuilder('trip')
      .innerJoin(
        'trip.members',
        'member',
        'member.userId = :userId AND member.status = :status',
        {
          userId,
          status: TripMemberStatus.PENDING,
        },
      )
      .leftJoinAndSelect('trip.creator', 'creator')
      .leftJoinAndSelect('trip.members', 'allMembers')
      .leftJoinAndSelect('allMembers.user', 'memberUser')
      .orderBy('trip.created_at', 'DESC')
      .getMany();

    return invitations;
  }

  async lockTrip(tripId: string, userId: string): Promise<Trip> {
      const trip = await this.findOne(tripId, userId);
  
      if (trip.created_by !== userId) {
        throw new ForbiddenException('Only the trip creator can lock this transportation');
      }
  
      if (trip.isLocked) {
        throw new ForbiddenException('Trip is already locked');
      }
  
      await this.tripRepository.update(tripId, {
        isLocked: true,
        lockedAt: new Date(),
      });
  
      return this.findOne(tripId, userId);
    }

    async getTripStatistics(tripId: string, userId: string): Promise<any> {
      const trip = await this.tripRepository
        .createQueryBuilder('trip')
        .leftJoinAndSelect('trip.creator', 'creator')
        .leftJoinAndSelect('trip.members', 'members')
        .leftJoinAndSelect('members.user', 'memberUser')
        .leftJoinAndSelect('trip.activities', 'activities')
        .leftJoinAndSelect('activities.participants', 'activityParticipants')
        .leftJoinAndSelect('trip.transportations', 'transportations')
        .leftJoinAndSelect('transportations.participants', 'transParticipants')
        .where('trip.tripId = :tripId', { tripId })
        .getOne();

      if (!trip) throw new NotFoundException('Trip not found');
      if (!trip.isLocked) throw new BadRequestException('Trip must be locked to view statistics');

      const isMember = trip.members.some(
        m => m.userId === userId && m.status === TripMemberStatus.ACCEPTED
      );
      if (!isMember) throw new ForbiddenException('You are not a member of this trip');

      const userActivities = trip.activities?.filter(a =>
        a.participants?.some(p => p.userId === userId)
      ) || [];

      const activitiesCostDetail = userActivities.map(activity => {
        const numParticipants = activity.participants?.length || 0;
        const costPerPerson =
          numParticipants > 0 ? Number(activity.cost) / numParticipants : 0;

        return {
          type: 'activity',
          id: activity.activityId,
          name: activity.name,
          totalCost: Number(activity.cost) || 0,
          numParticipants,
          costPerPerson,
          userShare: costPerPerson,
        };
      });

      const userTransportations = trip.transportations?.filter(t =>
        t.participants?.some(p => p.userId === userId)
      ) || [];

      const transportationCostDetail = userTransportations.map(trans => {
        const numParticipants = trans.participants?.length || 0;
        const costPerPerson =
          numParticipants > 0 ? Number(trans.cost) / numParticipants : 0;

        return {
          type: 'transportation',
          id: trans.transId,
          method: trans.method,
          totalCost: Number(trans.cost) || 0,
          numParticipants,
          costPerPerson,
          userShare: costPerPerson,
          fromActivityId: trans.fromActivityId,
          toActivityId: trans.toActivityId,
        };
      });

      const totalUserCost =
        [...activitiesCostDetail, ...transportationCostDetail].reduce(
          (sum, item) => sum + item.userShare,
          0,
        );

      const tripMembers = trip.members
        .filter(m => m.status === TripMemberStatus.ACCEPTED)
        .map(m => ({
          userId: m.user.userId,
          username: m.user.username,
          email: m.user.email,
          role: m.role,
          status: m.status,
        }));

      return {
        trip: {
          tripId: trip.tripId,
          name: trip.name,
          description: trip.description,
          image: trip.image,
          start_date: trip.start_date,
          end_date: trip.end_date,
          location: trip.location,
          budget: trip.budget,
          status: trip.status,
          isLocked: trip.isLocked,
          lockedAt: trip.lockedAt,
          created_by: trip.created_by,
          creator: {
            userId: trip.creator?.userId,
            username: trip.creator?.username,
            email: trip.creator?.email,
          },
          members: tripMembers,
        },
        statistics: {
          totalMembers: tripMembers.length,
          totalActivities: userActivities.length,
          totalTransportations: userTransportations.length,
          totalUserCost,
          activityDetails: activitiesCostDetail,
          transportationDetails: transportationCostDetail,
        },
      };
    }

    async endTrip(tripId: string, userId: string): Promise<any> {
      const trip = await this.findOne(tripId, userId);

      if (trip.created_by !== userId) {
        throw new ForbiddenException('Only the trip creator can end the trip');
      }

      await this.tripRepository.update(tripId, {
        status: TripStatus.COMPLETED,
      });

      const lockedTrip = await this.lockTrip(tripId, userId);

      const statistics = await this.getTripStatistics(tripId, userId);

      return {
        message: 'Trip ended successfully',
        trip: lockedTrip,
        statistics,
      };
    }

}
