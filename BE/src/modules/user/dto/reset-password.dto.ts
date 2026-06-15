import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ResetPasswordDto {
  @ApiProperty({ example: 'reset-token-here' })
  @IsString()
  resetToken: string;

  @ApiProperty({ example: 'newPassword123!' })
  @IsString()
  @MinLength(6)
  newPassword: string;
}