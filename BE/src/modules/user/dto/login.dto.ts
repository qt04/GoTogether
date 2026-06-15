import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    example: 'user123',
    description: 'Username or email address'
  })
  @IsString()
  username: string;

  @ApiProperty({ example: 'strongPassword123!' })
  @IsString()
  password: string;
}
