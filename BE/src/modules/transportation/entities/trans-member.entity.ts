import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Transportation } from './transportation.entity';
import { User } from '../../user/entities/user.entity';

@Entity('transportation_members')
export class TransportationMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  transId: string;

  @Column()
  userId: string;

  @CreateDateColumn()
  joinedAt: Date;

  // Relations
  @ManyToOne(() => Transportation, transportation => transportation.participants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'transId' })
  transportation: Transportation;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;
}