import { Entity, Column, ManyToOne, JoinColumn, CreateDateColumn, PrimaryColumn } from 'typeorm';
import { Trip } from './trip.entity';
import { User } from '../../user/entities/user.entity';
import { TripMemberRole } from '../enum/trip-member-role.enum';
import { TripMemberStatus } from '../enum/trip-member-status.enum';

@Entity('trip_members')
export class TripMember {
  @PrimaryColumn()
  tripId: string;

  @PrimaryColumn()
  userId: string;

  @Column({
    type: 'enum',
    enum: TripMemberRole,
    default: TripMemberRole.MEMBER
  })
  role: TripMemberRole;

  @Column({
    type: 'enum',
    enum: TripMemberStatus,
    default: TripMemberStatus.PENDING
  })
  status: TripMemberStatus;

  @CreateDateColumn()
  joined_at: Date;

  // Relations
  @ManyToOne(() => Trip, trip => trip.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tripId' })
  trip: Trip;

  @ManyToOne(() => User, user => user.trip_memberships)
  @JoinColumn({ name: 'userId' })
  user: User;
}