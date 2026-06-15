import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transportation } from './entities/transportation.entity';
import { TransportationMember } from './entities/trans-member.entity';
import { TripMember } from '../trip/entities/trip-member.entity';
import { TripMemberStatus } from '../trip/enum/trip-member-status.enum';
import { CreateTransportationDto } from './dto/create-trans.dto';
import { UpdateTransportationDto } from './dto/update-trans.dto';

@Injectable()
export class TransportationService {
  constructor(
    @InjectRepository(Transportation)
    private transportationRepository: Repository<Transportation>,
    @InjectRepository(TransportationMember)
    private transportationMemberRepository: Repository<TransportationMember>,
    @InjectRepository(TripMember)
    private tripMemberRepository: Repository<TripMember>,
  ) {}

  async create(createTransportationDto: CreateTransportationDto, userId: string): Promise<Transportation> {
    const tripMember = await this.tripMemberRepository.findOne({
      where: { 
        tripId: createTransportationDto.tripId, 
        userId: userId,
        status: TripMemberStatus.ACCEPTED 
      },
    });

    if (!tripMember) {
      throw new ForbiddenException('You are not a member of this trip');
    }

    const transportation = this.transportationRepository.create({
      ...createTransportationDto,
      createdBy: userId,
      isLocked: false,
    });

    const savedTransportation = await this.transportationRepository.save(transportation);

    // Determine which users to enroll
    let usersToEnroll: string[] = [];
    
    if (createTransportationDto.enrolledUserIds && createTransportationDto.enrolledUserIds.length > 0) {
      // If specific users are provided, use them
      usersToEnroll = createTransportationDto.enrolledUserIds;
    } else {
      // If not provided or empty, auto-enroll ALL accepted trip members
      const acceptedTripMembers = await this.tripMemberRepository.find({
        where: { tripId: createTransportationDto.tripId, status: TripMemberStatus.ACCEPTED },
      });
      usersToEnroll = acceptedTripMembers.map(tm => tm.userId);
    }

    // Enroll the selected users
    for (const userIdToEnroll of usersToEnroll) {
      const exists = await this.transportationMemberRepository.findOne({
        where: { transId: savedTransportation.transId, userId: userIdToEnroll },
      });

      if (!exists) {
        const member = this.transportationMemberRepository.create({
          transId: savedTransportation.transId,
          userId: userIdToEnroll,
        });
        await this.transportationMemberRepository.save(member);
      }
    }

    // Reload transportation with participants populated
    const transportationWithParticipants = await this.transportationRepository
      .createQueryBuilder('transportation')
      .leftJoinAndSelect('transportation.creator', 'creator')
      .leftJoinAndSelect('transportation.participants', 'participants')
      .leftJoinAndSelect('participants.user', 'participantUser')
      .where('transportation.transId = :transId', { transId: savedTransportation.transId })
      .getOne();

    return transportationWithParticipants || savedTransportation;
  }

  async findByTrip(tripId: string, userId: string): Promise<Transportation[]> {
    const tripMember = await this.tripMemberRepository.findOne({
      where: { tripId: tripId, userId: userId, status: TripMemberStatus.ACCEPTED },
    });

    if (!tripMember) {
      throw new ForbiddenException('You are not a member of this trip');
    }

    return this.transportationRepository
      .createQueryBuilder('transportation')
      .leftJoinAndSelect('transportation.creator', 'creator')
      .leftJoinAndSelect('transportation.participants', 'participants')
      .leftJoinAndSelect('participants.user', 'participantUser')
      .where('transportation.tripId = :tripId', { tripId })
      .orderBy('transportation.createdAt', 'DESC')
      .getMany();
  }

  async findOne(id: string, userId: string): Promise<Transportation> {
    const transportation = await this.transportationRepository
      .createQueryBuilder('transportation')
      .leftJoinAndSelect('transportation.creator', 'creator')
      .leftJoinAndSelect('transportation.participants', 'participants')
      .leftJoinAndSelect('participants.user', 'participantUser')
      .leftJoinAndSelect('transportation.trip', 'trip')
      .leftJoinAndSelect('transportation.fromActivity', 'fromActivity')
      .leftJoinAndSelect('transportation.toActivity', 'toActivity')
      .where('transportation.transId = :id', { id })
      .getOne();

    if (!transportation) {
      throw new NotFoundException('Transportation not found');
    }

    const tripMember = await this.tripMemberRepository.findOne({
      where: { 
        tripId: transportation.tripId, 
        userId: userId, 
        status: TripMemberStatus.ACCEPTED 
      },
    });

    if (!tripMember) {
      throw new ForbiddenException('You are not a member of this trip');
    }

    return transportation;
  }

  async joinTransportation(transId: string, userId: string): Promise<TransportationMember> {
    const transportation = await this.findOne(transId, userId);

    if (transportation.isLocked) {
      throw new ForbiddenException('Cannot join a locked transportation');
    }

    let transportationMember = await this.transportationMemberRepository.findOne({
      where: { transId, userId },
    });

    if (transportationMember) {
      return transportationMember;
    }

    transportationMember = this.transportationMemberRepository.create({
      transId,
      userId,
    });
    
    return this.transportationMemberRepository.save(transportationMember);
  }

  async leaveTransportation(transId: string, userId: string): Promise<void> {
    const transportation = await this.findOne(transId, userId);

    if (transportation.isLocked) {
      throw new ForbiddenException('Cannot leave a locked transportation. The transportation has been finalized.');
    }

    const transportationMember = await this.transportationMemberRepository.findOne({
      where: { transId, userId },
    });

    if (!transportationMember) {
      throw new NotFoundException('You are not a participant of this transportation');
    }

    await this.transportationMemberRepository.remove(transportationMember);
  }

  async lockTransportation(transId: string, userId: string): Promise<Transportation> {
    const transportation = await this.findOne(transId, userId);

    if (transportation.createdBy !== userId) {
      throw new ForbiddenException('Only the transportation creator can lock this transportation');
    }

    if (transportation.isLocked) {
      throw new ForbiddenException('Transportation is already locked');
    }

    await this.transportationRepository.update(transId, {
      isLocked: true,
      lockedAt: new Date(),
    });

    return this.findOne(transId, userId);
  }

  async update(id: string, updateTransportationDto: UpdateTransportationDto, userId: string): Promise<Transportation> {
    const transportation = await this.findOne(id, userId);
    
    if (transportation.createdBy !== userId) {
      throw new ForbiddenException('Only the transportation creator can update this transportation');
    }

    if (transportation.isLocked) {
      throw new ForbiddenException('Cannot update a locked transportation');
    }

    // Extract enrolledUserIds and remove it from the update object
    const { enrolledUserIds, ...updateData } = updateTransportationDto;

    // Update transportation fields (excluding enrolledUserIds)
    await this.transportationRepository.update(id, updateData);
    
    return this.findOne(id, userId);
  }

  async remove(id: string, userId: string): Promise<void> {
    const transportation = await this.findOne(id, userId);
    
    if (transportation.createdBy !== userId) {
      throw new ForbiddenException('Only the transportation creator can delete this transportation');
    }

    if (transportation.isLocked) {
      throw new ForbiddenException('Cannot delete a locked transportation');
    }

    await this.transportationRepository.remove(transportation);
  }

  async getMyTransportations(userId: string): Promise<Transportation[]> {
    return this.transportationRepository
      .createQueryBuilder('transportation')
      .innerJoin('transportation.participants', 'participant', 'participant.userId = :userId', { 
        userId
      })
      .leftJoinAndSelect('transportation.creator', 'creator')
      .leftJoinAndSelect('transportation.trip', 'trip')
      .leftJoinAndSelect('transportation.participants', 'allParticipants')
      .leftJoinAndSelect('allParticipants.user', 'participantUser')
      .leftJoinAndSelect('transportation.fromActivity', 'fromActivity')
      .leftJoinAndSelect('transportation.toActivity', 'toActivity')
      .orderBy('transportation.createdAt', 'DESC')
      .getMany();
  }
}