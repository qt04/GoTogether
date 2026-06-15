import { PartialType } from '@nestjs/swagger';
import { CreateTripDto } from './create-trip.dto';
import { IsEnum, IsOptional } from 'class-validator';
import { TripStatus } from '../enum/trip-status.enum';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateTripDto extends PartialType(CreateTripDto) {
  @ApiProperty({ 
    example: 'PLANNING',
    enum: TripStatus,
    required: false 
  })
  @IsEnum(TripStatus)
  @IsOptional()
  status?: TripStatus;
}
