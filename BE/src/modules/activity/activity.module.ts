import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityService } from './activity.service';
import { ActivityController } from './activity.controller';
import { Activity } from './entities/activity.entity';
import { ActivityMember } from './entities/activity-member.entity';
import { TripMember } from '../trip/entities/trip-member.entity';
import { TripModule } from '../trip/trip.module';
import { Trip } from '../trip/entities/trip.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Activity, ActivityMember, TripMember, Trip]), TripModule],
  controllers: [ActivityController],
  providers: [ActivityService],
  exports: [ActivityService],
})
export class ActivityModule {}