import {
  Body,
  Controller,
  Post,
  UseGuards,
  Req,
  Get,
  Put,
  UseInterceptors,
  ClassSerializerInterceptor,
  HttpStatus,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthService } from '../services/auth.service';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { ChangePasswordDto } from '../dto/change-password.dto';
import { UpdateProfileDto } from '../dto/update-profile.dto';
import { ForgotPasswordDto } from '../dto/forgot-password.dto';
import { VerifyResetCodeDto } from '../dto/verify-reset-code.dto';
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { UpdateFcmTokenDto } from '../dto/update-fcm-token.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { Roles } from '../decorators/roles.decorator';
import { Public } from '../decorators/public.decorator';
import { Role } from '../enums/role.enum';
import { Request } from 'express';
import { RolesGuard } from '../guards/roles.guard';

@ApiTags('Auth')
@Controller('auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(ClassSerializerInterceptor)
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Post('register')
  @UseInterceptors(FileInterceptor('avatar'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        username: { type: 'string', example: 'john_doe' },
        email: { type: 'string', example: 'john@example.com' },
        password: { type: 'string', example: 'Password123!' },
        phone: { type: 'string', example: '+84123456789' },
        avatar: {
          type: 'string',
          format: 'binary',
          description:
            'Avatar image file (optional, max 5MB, jpg/png/gif/webp)',
        },
      },
      required: ['username', 'email', 'password'],
    },
  })
  @ApiOkResponse({
    description: 'Registered successfully. Returns access and refresh tokens.',
  })
  @ApiBadRequestResponse({
    description: 'Validation failed or email already registered',
  })
  async register(
    @Body() registerDto: RegisterDto,
    @UploadedFile() avatar?: Express.Multer.File,
  ) {
    const result = await this.authService.register(registerDto, avatar);
    return {
      message: 'User registered successfully',
      statusCode: HttpStatus.CREATED,
      status: 'success',
      data: result,
    };
  }

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({ description: 'Login successful. Returns tokens and user.' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  async login(@Body() loginDto: LoginDto) {
    const result = await this.authService.login(loginDto);
    return {
      message: 'Login successful',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: result,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Logout current user (invalidate refresh token)' })
  @ApiOkResponse({ description: 'Logged out successfully' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  async logout(@Req() req: Request) {
    const user = req.user as { userId: string };
    await this.authService.logout(user.userId);
    return {
      message: 'Logged out successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        refreshToken: {
          type: 'string',
          example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        },
      },
      required: ['refreshToken'],
    },
  })
  @ApiOkResponse({ description: 'New tokens returned' })
  @ApiBadRequestResponse({ description: 'Invalid payload' })
  @ApiUnauthorizedResponse({ description: 'Invalid refresh token' })
  async refreshTokens(@Body() body: { refreshToken: string }) {
    const tokens = await this.authService.refreshTokens(body.refreshToken);
    return {
      message: 'Tokens refreshed successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: tokens,
    };
  }

  @Get('me')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiOkResponse({ description: 'Current user profile retrieved' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  async getCurrentUser(@Req() req: Request) {
    const user = req.user as { userId: string };
    const userProfile = await this.authService.validateUser(user.userId);
    return {
      message: 'User profile retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: userProfile,
    };
  }

  @Roles(Role.ADMIN)
  @Get('admin-only')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Admin-only endpoint' })
  @ApiOkResponse({ description: 'Accessible only by admins' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  adminOnly() {
    return {
      message: 'Admin access granted',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: {
        message: 'Only admins can see this',
        userRole: 'admin',
      },
    };
  }

  @Get('protected')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Protected endpoint' })
  @ApiOkResponse({ description: 'Accessible by authenticated users' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  protected(@Req() req: Request) {
    const user = req.user as {
      userId: string;
      email: string;
      username: string;
      phone: string;
    };
    return {
      message: 'Protected resource accessed successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: {
        message: 'You are authenticated and can access this resource',
        user: {
          userId: user.userId,
          email: user.email,
          username: user.username,
          phone: user.phone,
        },
      },
    };
  }

  @Put('change-password')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Change user password' })
  @ApiBody({ type: ChangePasswordDto })
  @ApiOkResponse({ description: 'Password changed successfully' })
  @ApiBadRequestResponse({ description: 'Current password is incorrect' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  async changePassword(
    @Req() req: Request,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    const user = req.user as { userId: string };
    await this.authService.changePassword(user.userId, changePasswordDto);
    return {
      message: 'Password changed successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }

  @Put('profile')
  @ApiBearerAuth('JWT-auth')
  @UseInterceptors(FileInterceptor('avatar'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update user profile' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        username: { type: 'string', example: 'john_doe' },
        email: { type: 'string', example: 'john@example.com' },
        phone: { type: 'string', example: '+84123456789' },
        avatar: {
          type: 'string',
          format: 'binary',
          description:
            'Avatar image file (optional, max 5MB, jpg/png/gif/webp). If provided, replaces current avatar.',
        },
      },
    },
  })
  @ApiOkResponse({ description: 'Profile updated successfully' })
  @ApiBadRequestResponse({ description: 'Email or username already in use' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  async updateProfile(
    @Req() req: Request,
    @Body() updateProfileDto: UpdateProfileDto,
    @UploadedFile() avatar?: Express.Multer.File,
  ) {
    const user = req.user as { userId: string };
    const updatedUser = await this.authService.updateProfile(
      user.userId,
      updateProfileDto,
      avatar,
    );
    return {
      message: 'Profile updated successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: updatedUser,
    };
  }

  @Public()
  @Post('forgot-password')
  @ApiOperation({ summary: 'Request password reset code' })
  @ApiBody({ type: ForgotPasswordDto })
  @ApiOkResponse({ description: 'Password reset code sent to email' })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    await this.authService.forgotPassword(forgotPasswordDto);
    return {
      message:
        'Password reset code sent to your email. Code expires in 1 minute.',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }

  @Public()
  @Post('verify-reset-code')
  @ApiOperation({ summary: 'Verify reset code and get reset token' })
  @ApiBody({ type: VerifyResetCodeDto })
  @ApiOkResponse({ description: 'Code verified. Returns reset token.' })
  @ApiBadRequestResponse({ description: 'Invalid or expired reset code' })
  async verifyResetCode(@Body() verifyResetCodeDto: VerifyResetCodeDto) {
    const result = await this.authService.verifyResetCode(verifyResetCodeDto);
    return {
      message: 'Reset code verified successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: result,
    };
  }

  @Public()
  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password with token' })
  @ApiBody({ type: ResetPasswordDto })
  @ApiOkResponse({ description: 'Password reset successfully' })
  @ApiBadRequestResponse({ description: 'Invalid or expired reset token' })
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    await this.authService.resetPassword(resetPasswordDto);
    return {
      message: 'Password reset successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }

  @Put('fcm-token')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update FCM token for push notifications' })
  @ApiBody({ type: UpdateFcmTokenDto })
  @ApiOkResponse({ description: 'FCM token updated successfully' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  async updateFcmToken(
    @Req() req: Request,
    @Body() updateFcmTokenDto: UpdateFcmTokenDto,
  ) {
    const user = req.user as { userId: string };
    await this.authService.updateFcmToken(
      user.userId,
      updateFcmTokenDto.fcmToken,
    );
    return {
      message: 'FCM token updated successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }
}
