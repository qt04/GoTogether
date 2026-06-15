import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateFcmTokenDto {
  @ApiProperty({
    description: 'Firebase Cloud Messaging token from mobile app',
    example: 'eFtGh123456...',
  })
  @IsString()
  @IsNotEmpty()
  fcmToken: string;
}
