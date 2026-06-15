import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  UseGuards,
  Request,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../user/guards/jwt-auth.guard';
import { NotificationService } from './notification.service';
import { MarkReadDto } from './dto/mark-read.dto';

@ApiTags('notifications')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @ApiOperation({ summary: 'Get all notifications for current user' })
  @ApiResponse({
    status: 200,
    description: 'Notifications retrieved successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(@Request() req) {
    const notifications =
      await this.notificationService.findUserNotifications(req.user.userId);
    return {
      message: 'Notifications retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: notifications,
    };
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get count of unread notifications' })
  @ApiResponse({ status: 200, description: 'Unread count retrieved' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getUnreadCount(@Request() req) {
    const count = await this.notificationService.getUnreadCount(
      req.user.userId,
    );
    return {
      message: 'Unread count retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: { unreadCount: count },
    };
  }

  @Patch('mark-read')
  @ApiOperation({ summary: 'Mark notifications as read' })
  @ApiBody({ type: MarkReadDto })
  @ApiResponse({ status: 200, description: 'Notifications marked as read' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async markAsRead(@Body() markReadDto: MarkReadDto, @Request() req) {
    await this.notificationService.markAsRead(
      markReadDto.notificationIds,
      req.user.userId,
    );
    return {
      message: 'Notifications marked as read',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }

  @Post('mark-all-read')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  @ApiResponse({
    status: 200,
    description: 'All notifications marked as read',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async markAllAsRead(@Request() req) {
    await this.notificationService.markAllAsRead(req.user.userId);
    return {
      message: 'All notifications marked as read',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }
}
