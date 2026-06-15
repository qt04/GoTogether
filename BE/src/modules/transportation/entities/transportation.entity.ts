import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, OneToMany, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Trip } from '../../trip/entities/trip.entity';
import { User } from '../../user/entities/user.entity';
import { TransportationMember } from './trans-member.entity';
import { Activity } from '../../activity/entities/activity.entity';

@Entity('transportations')
export class Transportation {
  @PrimaryGeneratedColumn('uuid')
  transId: string;

  @Column()
  tripId: string;

  @Column()
  method: string; 

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  distance: number; 

  @Column({ type: 'decimal', precision: 15, scale: 2, nullable: true })
  cost: number;

  @Column({ default: false })
  isLocked: boolean;

  @Column({ type: 'timestamp', nullable: true })
  lockedAt: Date;

  @Column()
  createdBy: string;

  @Column({ type: 'uuid', nullable: true })
  fromActivityId: string;

  @Column({ type: 'uuid', nullable: true })
  toActivityId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @ManyToOne(() => Trip, trip => trip.transportations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tripId' })
  trip: Trip;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'createdBy' })
  creator: User;

  @ManyToOne(() => Activity, { 
    nullable: true,
    onDelete: 'CASCADE' 
  })
  @JoinColumn({ name: 'fromActivityId' })
  fromActivity: Activity;

  @ManyToOne(() => Activity, { 
    nullable: true,
    onDelete: 'CASCADE' 
  })
  @JoinColumn({ name: 'toActivityId' })
  toActivity: Activity;

  @OneToMany(() => TransportationMember, member => member.transportation, { cascade: true })
  participants: TransportationMember[];
}