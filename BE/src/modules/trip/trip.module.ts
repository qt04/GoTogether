import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TripService } from './trip.service';
import { TripController } from './trip.controller';
import { Trip } from './entities/trip.entity';
import { TripMember } from './entities/trip-member.entity';
import { User } from '../user/entities/user.entity';
import { UserModule } from '../user/user.module';
import { NotificationModule } from '../notification/notification.module';
import { TripRulesService } from './trip-rule.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Trip, TripMember, User]),
    UserModule,
    NotificationModule,
  ],
  controllers: [TripController],
  providers: [TripService, TripRulesService],
  exports: [TripService, TripRulesService],
})
export class TripModule {}
