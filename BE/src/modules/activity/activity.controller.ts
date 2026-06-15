import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { ActivityService } from './activity.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { JwtAuthGuard } from '../user/guards/jwt-auth.guard';

@ApiTags('activities')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('activities')
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new activity' })
  @ApiResponse({ status: 201, description: 'Activity created successfully' })
  @ApiResponse({
    status: 403,
    description: 'You are not a member of this trip',
  })
  async create(@Body() createActivityDto: CreateActivityDto, @Request() req) {
    const activity = await this.activityService.create(
      createActivityDto,
      req.user.userId,
    );
    return {
      message: 'Activity created successfully',
      statusCode: HttpStatus.CREATED,
      status: 'success',
      data: activity,
    };
  }

  @Get('myActivities')
  @ApiOperation({ summary: 'Get all activities user is participating in' })
  @ApiResponse({
    status: 200,
    description: 'User activities retrieved successfully',
  })
  async getMyActivities(@Request() req) {
    const activities = await this.activityService.getMyActivities(
      req.user.userId,
    );

    if (activities.length === 0) {
      return {
        message: 'You are not participating in any activities yet',
        statusCode: HttpStatus.OK,
        status: 'success',
        data: [],
      };
    }

    return {
      message: 'Your activities retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: activities,
    };
  }

  @Get('myTrip/:tripId')
  @ApiOperation({ summary: 'Get activities by trip ID' })
  @ApiResponse({
    status: 200,
    description: 'Trip activities retrieved successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'You are not a member of this trip',
  })
  async findByTrip(@Param('tripId') tripId: string, @Request() req) {
    const activities = await this.activityService.findByTrip(
      tripId,
      req.user.userId,
    );

    if (activities.length === 0) {
      return {
        message: 'No activities found for this trip',
        statusCode: HttpStatus.OK,
        status: 'success',
        data: [],
      };
    }

    return {
      message: 'Trip activities retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: activities,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get activity by ID' })
  @ApiResponse({
    status: 200,
    description: 'Activity details retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  @ApiResponse({
    status: 403,
    description: 'You are not a member of this trip',
  })
  async findOne(@Param('id') id: string, @Request() req) {
    const activity = await this.activityService.findOne(id, req.user.userId);
    return {
      message: 'Activity details retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: activity,
    };
  }

  @Post(':id/join')
  @ApiOperation({ summary: 'Join activity' })
  @ApiResponse({ status: 200, description: 'Successfully joined activity' })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  @ApiResponse({
    status: 403,
    description: 'You are not a member of this trip',
  })
  async joinActivity(@Param('id') id: string, @Request() req) {
    try {
      const participation = await this.activityService.joinActivity(
        id,
        req.user.userId,
      );

      return {
        message: 'Successfully joined activity',
        statusCode: HttpStatus.OK,
        status: 'success',
        data: participation,
      };
    } catch (error) {
      if (error.message === 'ALREADY_JOINED') {
        return {
          message: 'You have already joined this activity',
          statusCode: HttpStatus.OK,
          status: 'success',
        };
      }
      throw error;
    }
  }

  @Post(':id/leave')
  @ApiOperation({ summary: 'Leave activity' })
  @ApiResponse({ status: 200, description: 'Successfully left activity' })
  @ApiResponse({
    status: 404,
    description: 'Activity not found or you are not a participant',
  })
  @ApiResponse({
    status: 403,
    description: 'You are not a member of this trip',
  })
  async leaveActivity(@Param('id') id: string, @Request() req) {
    await this.activityService.leaveActivity(id, req.user.userId);

    return {
      message: 'Successfully left activity',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }

  @Post(':id/lock')
  @ApiOperation({ summary: 'Lock activity (creator only)' })
  @ApiResponse({ status: 200, description: 'Successfully locked activity' })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  @ApiResponse({
    status: 403,
    description: 'Only creator can lock or activity already locked',
  })
  async lockActivity(@Param('id') id: string, @Request() req) {
    const activity = await this.activityService.lockActivity(
      id,
      req.user.userId,
    );

    return {
      message: 'Successfully locked activity',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: activity,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update activity (creator only)' })
  @ApiResponse({ status: 200, description: 'Activity updated successfully' })
  @ApiResponse({
    status: 403,
    description: 'Only activity creator can update this activity',
  })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  async update(
    @Param('id') id: string,
    @Body() updateActivityDto: UpdateActivityDto,
    @Request() req,
  ) {
    const activity = await this.activityService.update(
      id,
      updateActivityDto,
      req.user.userId,
    );
    return {
      message: 'Activity updated successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: activity,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete activity (creator only)' })
  @ApiResponse({ status: 200, description: 'Activity deleted successfully' })
  @ApiResponse({
    status: 403,
    description: 'Only activity creator can delete this activity',
  })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  async remove(@Param('id') id: string, @Request() req) {
    await this.activityService.remove(id, req.user.userId);
    return {
      message: 'Activity deleted successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }
}
