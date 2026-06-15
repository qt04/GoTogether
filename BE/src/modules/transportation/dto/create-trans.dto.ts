import { IsString, IsNotEmpty, IsNumber, IsOptional, IsUUID, Min, IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTransportationDto {
  @ApiProperty({ example: 'uuid-trip-id' })
  @IsString()
  @IsNotEmpty()
  tripId: string;

  @ApiProperty({ example: 'car', description: 'Transportation method (car, bus, train, flight, etc.)' })
  @IsString()
  @IsNotEmpty()
  method: string;

  @ApiProperty({ example: 150.5, required: false })
  @IsNumber()
  @IsOptional()
  @Min(0)
  distance?: number;

  @ApiProperty({ example: 500000, required: false })
  @IsNumber()
  @IsOptional()
  @Min(0)
  cost?: number;

  @ApiProperty({ example: 'uuid-activity-id', required: false, description: 'Starting activity ID' })
  @IsUUID()
  @IsOptional()
  fromActivityId?: string;

  @ApiProperty({ example: 'uuid-activity-id', required: false, description: 'Destination activity ID' })
  @IsUUID()
  @IsOptional()
  toActivityId?: string;

  @ApiProperty({ 
    example: ['user-id-1', 'user-id-2'], 
    description: 'Array of user IDs to enroll in the transportation. If not provided or empty, all trip members will be enrolled.',
    required: false
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  enrolledUserIds?: string[];
}