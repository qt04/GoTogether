import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransportationService } from './trans.service';
import { TransportationController } from './trans.controller';
import { Transportation } from './entities/transportation.entity';
import { TransportationMember } from './entities/trans-member.entity';
import { TripMember } from '../trip/entities/trip-member.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Transportation,
      TransportationMember,
      TripMember,
    ]),
  ],
  controllers: [TransportationController],
  providers: [TransportationService],
  exports: [TransportationService],
})
export class TransportationModule {}
