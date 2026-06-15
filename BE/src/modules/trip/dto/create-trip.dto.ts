import { IsString, IsNotEmpty, IsOptional, IsDateString, IsNumber, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTripDto {
  @ApiProperty({ example: 'Trip to Da Lat' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'A wonderful trip to Da Lat with friends' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: '2024-12-01' })
  @IsDateString()
  start_date: string;

  @ApiProperty({ example: '2024-12-05' })
  @IsDateString()
  end_date: string;

  @ApiProperty({ example: 'Da Lat, Vietnam' })
  @IsString()
  @IsNotEmpty()
  location: string;

  @ApiProperty({ example: 5000000 })
  @IsNumber()
  @IsOptional()
  budget?: number;

  @ApiProperty({ 
    example: 'https://example.com/trip-image.jpg',
    description: 'URL of trip cover image' 
  })
  @IsString()
  @IsOptional()
  @IsUrl()
  image?: string;
}