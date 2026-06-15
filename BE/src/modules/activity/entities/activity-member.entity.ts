import { Entity, Column, ManyToOne, JoinColumn, CreateDateColumn, PrimaryColumn } from 'typeorm';
import { Activity } from './activity.entity';
import { User } from '../../user/entities/user.entity';

@Entity('activity_members')
export class ActivityMember {
  @PrimaryColumn()
  activityId: string;

  @PrimaryColumn()
  userId: string;

  @CreateDateColumn()
  joined_at: Date;

  // Relations
  @ManyToOne(() => Activity, activity => activity.participants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'activityId' })
  activity: Activity;

  @ManyToOne(() => User, user => user.activity_memberships)
  @JoinColumn({ name: 'userId' })
  user: User;
}