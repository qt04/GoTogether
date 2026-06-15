import { Injectable, ForbiddenException } from '@nestjs/common';
import { Trip } from './entities/trip.entity';

@Injectable()
export class TripRulesService {
  ensureTripNotLocked(trip: Trip) {
    if (trip.isLocked) {
      throw new ForbiddenException('Trip has ended and cannot be modified');
    }
  }
}
