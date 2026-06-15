import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Request, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { TransportationService } from './trans.service';
import { CreateTransportationDto } from './dto/create-trans.dto';
import { UpdateTransportationDto } from './dto/update-trans.dto';
import { JwtAuthGuard } from '../user/guards/jwt-auth.guard';

@ApiTags('transportations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('transportations')
export class TransportationController {
  constructor(private readonly transportationService: TransportationService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new transportation' })
  @ApiResponse({ status: 201, description: 'Transportation created successfully' })
  @ApiResponse({ status: 403, description: 'You are not a member of this trip' })
  async create(@Body() createTransportationDto: CreateTransportationDto, @Request() req) {
    const transportation = await this.transportationService.create(createTransportationDto, req.user.userId);
    return {
      message: 'Transportation created successfully',
      statusCode: HttpStatus.CREATED,
      status: 'success',
      data: transportation,
    };
  }

  @Get('myTransportations')
  @ApiOperation({ summary: 'Get all transportations user is participating in' })
  @ApiResponse({ status: 200, description: 'User transportations retrieved successfully' })
  async getMyTransportations(@Request() req) {
    const transportations = await this.transportationService.getMyTransportations(req.user.userId);
    
    if (transportations.length === 0) {
      return {
        message: 'You are not participating in any transportations yet',
        statusCode: HttpStatus.OK,
        status: 'success',
        data: [],
      };
    }

    return {
      message: 'Your transportations retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: transportations,
    };
  }

  @Get('myTrip/:tripId')
  @ApiOperation({ summary: 'Get transportations by trip ID' })
  @ApiResponse({ status: 200, description: 'Trip transportations retrieved successfully' })
  @ApiResponse({ status: 403, description: 'You are not a member of this trip' })
  async findByTrip(@Param('tripId') tripId: string, @Request() req) {
    const transportations = await this.transportationService.findByTrip(tripId, req.user.userId);
    
    if (transportations.length === 0) {
      return {
        message: 'No transportations found for this trip',
        statusCode: HttpStatus.OK,
        status: 'success',
        data: [],
      };
    }

    return {
      message: 'Trip transportations retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: transportations,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get transportation by ID' })
  @ApiResponse({ status: 200, description: 'Transportation details retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Transportation not found' })
  @ApiResponse({ status: 403, description: 'You are not a member of this trip' })
  async findOne(@Param('id') id: string, @Request() req) {
    const transportation = await this.transportationService.findOne(id, req.user.userId);
    return {
      message: 'Transportation details retrieved successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: transportation,
    };
  }

  @Post(':id/join')
  @ApiOperation({ summary: 'Join transportation' })
  @ApiResponse({ status: 200, description: 'Successfully joined transportation' })
  @ApiResponse({ status: 404, description: 'Transportation not found' })
  @ApiResponse({ status: 403, description: 'You are not a member of this trip or transportation is locked' })
  async joinTransportation(@Param('id') id: string, @Request() req) {
    const participation = await this.transportationService.joinTransportation(id, req.user.userId);
    
    return {
      message: 'Successfully joined transportation',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: participation,
    };
  }

  @Post(':id/leave')
  @ApiOperation({ summary: 'Leave transportation' })
  @ApiResponse({ status: 200, description: 'Successfully left transportation' })
  @ApiResponse({ status: 404, description: 'Transportation not found or you are not a participant' })
  @ApiResponse({ status: 403, description: 'Transportation is locked' })
  async leaveTransportation(@Param('id') id: string, @Request() req) {
    await this.transportationService.leaveTransportation(id, req.user.userId);
    
    return {
      message: 'Successfully left transportation',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }

  @Post(':id/lock')
  @ApiOperation({ summary: 'Lock transportation (creator only)' })
  @ApiResponse({ status: 200, description: 'Successfully locked transportation' })
  @ApiResponse({ status: 404, description: 'Transportation not found' })
  @ApiResponse({ status: 403, description: 'Only creator can lock or already locked' })
  async lockTransportation(@Param('id') id: string, @Request() req) {
    const transportation = await this.transportationService.lockTransportation(id, req.user.userId);
    
    return {
      message: 'Successfully locked transportation',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: transportation,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update transportation (creator only)' })
  @ApiResponse({ status: 200, description: 'Transportation updated successfully' })
  @ApiResponse({ status: 403, description: 'Only creator can update or transportation is locked' })
  @ApiResponse({ status: 404, description: 'Transportation not found' })
  async update(@Param('id') id: string, @Body() updateTransportationDto: UpdateTransportationDto, @Request() req) {
    const transportation = await this.transportationService.update(id, updateTransportationDto, req.user.userId);
    return {
      message: 'Transportation updated successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
      data: transportation,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete transportation (creator only)' })
  @ApiResponse({ status: 200, description: 'Transportation deleted successfully' })
  @ApiResponse({ status: 403, description: 'Only creator can delete or transportation is locked' })
  @ApiResponse({ status: 404, description: 'Transportation not found' })
  async remove(@Param('id') id: string, @Request() req) {
    await this.transportationService.remove(id, req.user.userId);
    return {
      message: 'Transportation deleted successfully',
      statusCode: HttpStatus.OK,
      status: 'success',
    };
  }
}