import { IsString, IsNotEmpty, IsOptional, IsDateString, IsNumber, IsUUID, IsEnum, IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateActivityDto {
  @ApiProperty({ example: 'uuid-of-trip' })
  @IsUUID()
  tripId: string;

  @ApiProperty({ example: 'Visit Dalat Flower Garden' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Beautiful flower garden with many photo spots' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 'Dalat Flower Garden, Vietnam' })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiProperty({ example: '2024-12-01T09:00:00Z' })
  @IsDateString()
  start_time: string;

  @ApiProperty({ example: '2024-12-01T12:00:00Z' })
  @IsDateString()
  end_time: string;

  @ApiProperty({ example: 50000 })
  @IsNumber()
  @IsOptional()
  cost?: number;

  @ApiProperty({ example: 'VND' })
  @IsString()
  @IsOptional()
  currency?: string;

  @ApiProperty({ 
    example: ['user-id-1', 'user-id-2'], 
    description: 'Array of user IDs to enroll in the activity. If not provided or empty, all trip members will be enrolled.' 
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  enrolledUserIds?: string[];

}