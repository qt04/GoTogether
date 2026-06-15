import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { PasswordReset } from '../entities/password-reset.entity';
import { RegisterDto } from '../../user/dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { ChangePasswordDto } from '../dto/change-password.dto';
import { UpdateProfileDto } from '../dto/update-profile.dto';
import { ForgotPasswordDto } from '../dto/forgot-password.dto';
import { VerifyResetCodeDto } from '../dto/verify-reset-code.dto';
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { EmailService } from './email.service';
import { R2StorageService } from './r2-storage.service';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(PasswordReset)
    private passwordResetRepository: Repository<PasswordReset>,
    private jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    private readonly r2StorageService: R2StorageService,
  ) {}

  async register(registerDto: RegisterDto, avatar?: Express.Multer.File) {
    const existing = await this.userRepository.findOne({
      where: [{ email: registerDto.email }, { username: registerDto.username }],
    });

    if (existing) {
      throw new BadRequestException(
        'User with this email or username already exists',
      );
    }

    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    // Upload avatar if provided
    let avatarUrl: string | undefined = undefined;
    if (avatar) {
      avatarUrl = await this.r2StorageService.uploadFile(avatar, 'avatars');
    }

    const user = this.userRepository.create({
      ...registerDto,
      password: hashedPassword,
      avatar_url: avatarUrl,
    });

    const savedUser = await this.userRepository.save(user);

    const tokens = await this.getTokens(savedUser.userId, savedUser.email);
    await this.updateRefreshToken(savedUser.userId, tokens.refreshToken);

    return {
      tokens,
      user: {
        userId: savedUser.userId,
        username: savedUser.username,
        email: savedUser.email,
        phone: savedUser.phone,
        avatar_url: savedUser.avatar_url,
      },
    };
  }

  async login(loginDto: LoginDto) {
    const user = await this.userRepository.findOne({
      where: [{ username: loginDto.username }, { email: loginDto.username }],
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.getTokens(user.userId, user.email);
    await this.updateRefreshToken(user.userId, tokens.refreshToken);

    return {
      tokens,
      user: {
        userId: user.userId,
        username: user.username,
        email: user.email,
        phone: user.phone,
        avatar_url: user.avatar_url,
      },
    };
  }

  async refreshTokens(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
      }>(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET', {
          infer: true,
        }),
      });

      const user = await this.userRepository.findOne({
        where: { userId: payload.sub },
      });

      if (!user || !user.refresh_token) {
        throw new UnauthorizedException('Access Denied');
      }

      const refreshTokenMatches = await bcrypt.compare(
        refreshToken,
        user.refresh_token,
      );

      if (!refreshTokenMatches) {
        throw new UnauthorizedException('Access Denied');
      }

      const tokens = await this.getTokens(user.userId, user.email);
      await this.updateRefreshToken(user.userId, tokens.refreshToken);

      return tokens;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async logout(userId: string): Promise<void> {
    await this.userRepository.update(userId, { refresh_token: undefined });
  }

  async validateUser(userId: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { userId: userId },
      select: [
        'userId',
        'username',
        'email',
        'phone',
        'avatar_url',
        'created_at',
      ],
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  private async getTokens(userId: string, email: string) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        {
          sub: userId,
          email,
        },
        {
          secret: this.configService.get<string>('JWT_ACCESS_SECRET', {
            infer: true,
          }),
          expiresIn: '15m',
        },
      ),
      this.jwtService.signAsync(
        {
          sub: userId,
          email,
        },
        {
          secret: this.configService.get<string>('JWT_REFRESH_SECRET', {
            infer: true,
          }),
          expiresIn: '7d',
        },
      ),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }

  private async updateRefreshToken(userId: string, refreshToken: string) {
    const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);
    await this.userRepository.update(userId, {
      refresh_token: hashedRefreshToken,
    });
  }

  async changePassword(userId: string, changePasswordDto: ChangePasswordDto) {
    const user = await this.userRepository.findOne({
      where: { userId },
      select: ['userId', 'password'],
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(
      changePasswordDto.currentPassword,
      user.password,
    );

    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(changePasswordDto.newPassword, 10);
    await this.userRepository.update(userId, { password: hashedPassword });
  }

  async updateProfile(
    userId: string,
    updateProfileDto: UpdateProfileDto,
    avatar?: Express.Multer.File,
  ) {
    const user = await this.userRepository.findOne({
      where: { userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (updateProfileDto.email && updateProfileDto.email !== user.email) {
      const existingEmail = await this.userRepository.findOne({
        where: { email: updateProfileDto.email },
      });
      if (existingEmail) {
        throw new BadRequestException('Email already in use');
      }
    }

    if (
      updateProfileDto.username &&
      updateProfileDto.username !== user.username
    ) {
      const existingUsername = await this.userRepository.findOne({
        where: { username: updateProfileDto.username },
      });
      if (existingUsername) {
        throw new BadRequestException('Username already in use');
      }
    }

    // Handle avatar upload if provided
    let avatarUrl: string | undefined = undefined;
    if (avatar) {
      // Delete old avatar if exists
      if (user.avatar_url) {
        await this.r2StorageService.deleteFile(user.avatar_url);
      }
      // Upload new avatar
      avatarUrl = await this.r2StorageService.uploadFile(avatar, 'avatars');
    }

    // Update profile with avatar if provided
    const updateData = {
      ...updateProfileDto,
      ...(avatar && { avatar_url: avatarUrl }),
    };

    await this.userRepository.update(userId, updateData);

    const updatedUser = await this.userRepository.findOne({
      where: { userId },
      select: [
        'userId',
        'username',
        'email',
        'phone',
        'avatar_url',
        'created_at',
      ],
    });

    return updatedUser;
  }

  async updateFcmToken(userId: string, fcmToken: string): Promise<void> {
    console.log('Updating FCM token for user:', userId, fcmToken);
    await this.userRepository.update(userId, { fcm_token: fcmToken });
  }

  async forgotPassword(forgotPasswordDto: ForgotPasswordDto): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { email: forgotPasswordDto.email },
    });

    if (!user) {
      throw new NotFoundException('User with this email not found');
    }

    // Generate 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Set expiry to 1 minute from now
    const codeExpiresAt = new Date();
    codeExpiresAt.setMinutes(codeExpiresAt.getMinutes() + 1);

    // Invalidate old unused codes for this user
    await this.passwordResetRepository.update(
      { userId: user.userId, isUsed: false },
      { isUsed: true },
    );

    // Create new password reset entry
    const passwordReset = this.passwordResetRepository.create({
      userId: user.userId,
      code: code,
      codeExpiresAt: codeExpiresAt,
      codeVerified: false,
      isUsed: false,
    });

    await this.passwordResetRepository.save(passwordReset);

    // Send email with code
    await this.emailService.sendPasswordResetCode(user.email, code);

    // Clean up expired codes
    await this.passwordResetRepository.delete({
      codeExpiresAt: LessThan(new Date()),
    });
  }

  async verifyResetCode(
    verifyResetCodeDto: VerifyResetCodeDto,
  ): Promise<{ resetToken: string }> {
    const user = await this.userRepository.findOne({
      where: { email: verifyResetCodeDto.email },
    });

    if (!user) {
      throw new NotFoundException('User with this email not found');
    }

    // Find valid reset code
    const passwordReset = await this.passwordResetRepository.findOne({
      where: {
        userId: user.userId,
        code: verifyResetCodeDto.code,
        codeVerified: false,
        isUsed: false,
      },
    });

    if (!passwordReset) {
      throw new BadRequestException('Invalid or already used reset code');
    }

    // Check if code is expired
    if (new Date() > passwordReset.codeExpiresAt) {
      throw new BadRequestException('Reset code has expired');
    }

    // Generate reset token (valid for 15 minutes)
    const resetToken = crypto.randomBytes(32).toString('hex');
    const tokenExpiresAt = new Date();
    tokenExpiresAt.setMinutes(tokenExpiresAt.getMinutes() + 15);

    // Update password reset record
    await this.passwordResetRepository.update(passwordReset.resetId, {
      resetToken: resetToken,
      tokenExpiresAt: tokenExpiresAt,
      codeVerified: true,
    });

    return { resetToken };
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto): Promise<void> {
    // Find valid reset token
    const passwordReset = await this.passwordResetRepository.findOne({
      where: {
        resetToken: resetPasswordDto.resetToken,
        codeVerified: true,
        isUsed: false,
      },
      relations: ['user'],
    });

    if (!passwordReset) {
      throw new BadRequestException('Invalid or already used reset token');
    }

    // Check if token is expired
    if (new Date() > passwordReset.tokenExpiresAt) {
      throw new BadRequestException('Reset token has expired');
    }

    // Update password
    const hashedPassword = await bcrypt.hash(resetPasswordDto.newPassword, 10);
    await this.userRepository.update(passwordReset.userId, {
      password: hashedPassword,
    });

    // Mark as used
    await this.passwordResetRepository.update(passwordReset.resetId, {
      isUsed: true,
    });
  }
}
