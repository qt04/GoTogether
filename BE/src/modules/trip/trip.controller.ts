import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Request,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../user/guards/jwt-auth.guard';
import { CreateTripDto } from './dto/create-trip.dto';
import { UpdateTripDto } from './dto/update-trip.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { TripService } from './trip.service';
import { FileInterceptor } from '@nestjs/platform-express';

@ApiTags('trips')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('trips')
export class TripController {
  constructor(private readonly tripService: TripService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Create a new trip' })
  @ApiResponse({ status: 201, description: 'Trip created successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @UseInterceptors(FileInterceptor('image'))
  async create(
    @Body() createTripDto: CreateTripDto,
    @UploadedFile() image: Express.Multer.File,
    @Request() req,
  ) {
    const createdTrip = await this.tripService.create(
      createTripDto,
      req.user.userId,
      image, 
    );
    return {
      message: 'Trip created successfully',
      statusCode: HttpStatus.CREATED,
      status: 'success',
      data: createdTrip,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all trips for current user' })
  @ApiResponse({ status: 200, description: 'Trips retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(@Request() req) {
    const trips = await this.tripService.findUserTrips(req.user.userId);

    if (trips.length === 0) {
      return {
        message: 'You have no trips yet. Create your first trip!',
        statusCode: HttpStatus.OK,
        status: 'success',
        data: [],
      };
    }

    return {
      message: 'Trips retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: trips,
    };
  }

  @Get(':tripId')
  @ApiOperation({ summary: 'Get trip details by ID' })
  @ApiResponse({
    status: 200,
    description: 'Trip details retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Trip not found' })
  @ApiResponse({
    status: 403,
    description: 'You are not a member of this trip',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findOne(@Param('tripId') tripId: string, @Request() req) {
    const trip = await this.tripService.findOne(tripId, req.user.userId);
    return {
      message: 'Trip details retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: trip,
    };
  }

  @Patch(':tripId')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update trip (creator only)' })
  @ApiResponse({ status: 200, description: 'Trip updated successfully' })
  @ApiResponse({ status: 404, description: 'Trip not found' })
  @ApiResponse({
    status: 403,
    description: 'Only trip creator can edit this trip',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @UseInterceptors(FileInterceptor('image'))
  async update(
    @Param('tripId') tripId: string,
    @Body() updateTripDto: UpdateTripDto,
    @UploadedFile() image: Express.Multer.File,
    @Request() req,
  ) {
    const updatedTrip = await this.tripService.update(
      tripId,
      updateTripDto,
      req.user.userId,
      image,
    );
    return {
      message: 'Trip updated successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: updatedTrip,
    };
  }

  @Delete(':tripId')
  @ApiOperation({ summary: 'Delete trip (creator only)' })
  @ApiResponse({ status: 200, description: 'Trip deleted successfully' })
  @ApiResponse({ status: 404, description: 'Trip not found' })
  @ApiResponse({
    status: 403,
    description: 'Only trip creator can delete this trip',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async remove(@Param('tripId') tripId: string, @Request() req) {
    await this.tripService.deleteTrip(tripId, req.user.userId);
    return {
      message: 'Trip deleted successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: null,
    };
  }

  @Post(':tripId/invite')
  @ApiOperation({ summary: 'Invite user to trip by email (creator only)' })
  @ApiResponse({ status: 201, description: 'User invited successfully' })
  @ApiResponse({ status: 404, description: 'Trip or user not found' })
  @ApiResponse({
    status: 403,
    description: 'Only trip creator can invite members',
  })
  @ApiResponse({
    status: 409,
    description: 'User already invited or is a member',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async inviteMember(
    @Param('tripId') tripId: string,
    @Body() inviteMemberDto: InviteMemberDto,
    @Request() req,
  ) {
    const invitation = await this.tripService.inviteMember(
      tripId,
      inviteMemberDto,
      req.user.userId,
    );
    return {
      message: 'User invited successfully',
      statusCode: HttpStatus.CREATED,
      status: 'success',
      data: invitation,
    };
  }

  @Post(':tripId/accept')
  @ApiOperation({ summary: 'Accept trip invitation' })
  @ApiResponse({ status: 200, description: 'Invitation accepted successfully' })
  @ApiResponse({ status: 404, description: 'No pending invitation found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async acceptInvitation(@Param('tripId') tripId: string, @Request() req) {
    const member = await this.tripService.acceptInvitation(
      tripId,
      req.user.userId,
    );
    return {
      message: 'Trip invitation accepted successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: member,
    };
  }

  @Post(':tripId/decline')
  @ApiOperation({ summary: 'Decline trip invitation' })
  @ApiResponse({
    status: 200,
    description: 'Invitation declined successfully',
  })
  @ApiResponse({ status: 404, description: 'No pending invitation found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async declineInvitation(@Param('tripId') tripId: string, @Request() req) {
    await this.tripService.declineInvitation(tripId, req.user.userId);
    return {
      message: 'Trip invitation declined',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: null,
    };
  }

  @Get('invitations/pending')
  @ApiOperation({ summary: 'Get pending trip invitations' })
  @ApiResponse({
    status: 200,
    description: 'Pending invitations retrieved successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getPendingInvitations(@Request() req) {
    const invitations = await this.tripService.getPendingInvitations(
      req.user.userId,
    );
    return {
      message: 'Pending invitations retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: invitations,
    };
  }

  @Post(':tripId/end')
  @ApiOperation({ summary: 'End trip: lock trip and get statistics' })
  @ApiResponse({ status: 200, description: 'Trip ended successfully' })
  @ApiResponse({ status: 404, description: 'Trip not found' })
  @ApiResponse({ status: 403, description: 'Only trip creator can end this trip' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async endTrip(@Param('tripId') tripId: string, @Request() req) {
    const result = await this.tripService.endTrip(tripId, req.user.userId);
    return {
      message: 'Trip ended successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: result, 
    };
  }

  @Get(':tripId/statistics')
  @ApiOperation({ summary: 'Get trip statistics' })
  @ApiResponse({ status: 200, description: 'Trip statistics retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Trip not found' })
  @ApiResponse({ status: 403, description: 'Only trip members or creator can view statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTripStatistics(@Param('tripId') tripId: string, @Request() req) {
    const result = await this.tripService.getTripStatistics(tripId, req.user.userId);

    return {
      message: 'Trip statistics retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: result,
    };
  }

}
