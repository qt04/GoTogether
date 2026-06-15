import { PartialType } from '@nestjs/swagger';
import { CreateTransportationDto } from './create-trans.dto';

export class UpdateTransportationDto extends PartialType(CreateTransportationDto) {}