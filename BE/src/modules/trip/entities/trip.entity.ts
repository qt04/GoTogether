import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { TripMember } from './trip-member.entity';
import { TripStatus } from '../enum/trip-status.enum';
import { Activity } from '../../activity/entities/activity.entity';
import { Transportation } from '../../transportation/entities/transportation.entity';

@Entity('trips')
export class Trip {
  @PrimaryGeneratedColumn('uuid')
  tripId: string;

  @Column({ length: 255 })
  name: string;

  @Column('text', { nullable: true })
  description: string;

  @Column('text', { nullable: true })
  image: string;

  @Column('date')
  start_date: Date;

  @Column('date')
  end_date: Date;

  @Column({ length: 255 })
  location: string;

  @Column('decimal', { precision: 10, scale: 2, nullable: true })
  budget: number;

  @Column({
    type: 'enum',
    enum: TripStatus,
    default: TripStatus.PLANNING
  })
  status: TripStatus;

  @Column({ default: false })
  isLocked: boolean;

  @Column({ type: 'timestamp', nullable: true })
  lockedAt: Date;

  @Column({ name: 'created_by' })
  created_by: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  // Relations
  @ManyToOne(() => User, user => user.created_trips)
  @JoinColumn({ name: 'created_by' })
  creator: User;

  @OneToMany(() => TripMember, tripMember => tripMember.trip)
  members: TripMember[];

  @OneToMany(() => Activity, activity => activity.trip)
  activities: Activity[];

  @OneToMany(() => Transportation, transportation => transportation.trip)
  transportations: Transportation[];

}