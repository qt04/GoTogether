import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { Trip } from '../../trip/entities/trip.entity';
import { TripMember } from '../../trip/entities/trip-member.entity';
import { Activity } from '../../activity/entities/activity.entity';
import { ActivityMember } from '../../activity/entities/activity-member.entity';
// import { Transportation } from '../../transportation/entities/transportation.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  userId: string;

  @Column({ length: 50, unique: true })
  username: string;

  @Column({ length: 100, unique: true })
  email: string;

  @Exclude()
  @Column()
  password: string;

  @Column({ length: 20, nullable: true })
  phone: string;

  @Column('text', { nullable: true })
  avatar_url: string;

  @Exclude()
  @Column('text', { nullable: true })
  refresh_token: string;

  @Column('text', { nullable: true })
  fcm_token: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  // Relations
  @OneToMany(() => Trip, (trip) => trip.creator)
  created_trips: Trip[];

  @OneToMany(() => TripMember, (tripMember) => tripMember.user)
  trip_memberships: TripMember[];

  @OneToMany(() => Activity, (activity) => activity.creator)
  created_activities: Activity[];

  @OneToMany(() => ActivityMember, (activityMember) => activityMember.user)
  activity_memberships: ActivityMember[];
}
