import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { Trip } from '../../trip/entities/trip.entity';
import { User } from '../../user/entities/user.entity';
import { ActivityMember } from './activity-member.entity';


@Entity('activities')
export class Activity {
  @PrimaryGeneratedColumn('uuid')
  activityId: string;

  @Column()
  tripId: string;

  @Column({ length: 255 })
  name: string;

  @Column('text', { nullable: true })
  description: string;

  @Column({ length: 255, nullable: true })
  location: string;

  @Column('timestamp')
  start_time: Date;

  @Column('timestamp')
  end_time: Date;

  @Column('decimal', { precision: 10, scale: 2, nullable: true })
  cost: number;

  @Column({ length: 3, default: 'VND' })
  currency: string;

  @Column()
  created_by: string;

  @Column({ default: false })
  isLocked: boolean;
  
  @Column({ type: 'timestamp', nullable: true })
  lockedAt: Date;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  // Relations
  @ManyToOne(() => Trip, trip => trip.activities, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tripId' })
  trip: Trip;

  @ManyToOne(() => User, user => user.created_activities)
  @JoinColumn({ name: 'created_by' })
  creator: User;

  @OneToMany(() => ActivityMember, activityMember => activityMember.activity)
  participants: ActivityMember[];
}
