import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from './user.entity';

@Entity('password_resets')
export class PasswordReset {
  @PrimaryGeneratedColumn('uuid')
  resetId: string;

  @Column()
  userId: string;

  @Column()
  code: string;

  @Column({ nullable: true })
  resetToken: string;

  @Column()
  codeExpiresAt: Date;

  @Column({ nullable: true })
  tokenExpiresAt: Date;

  @Column({ default: false })
  codeVerified: boolean;

  @Column({ default: false })
  isUsed: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
}