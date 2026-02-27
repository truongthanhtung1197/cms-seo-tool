import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ROLE } from 'src/role/role.constant';
import { GetWorkersDto } from './dto/get-workers.dto';
import { WorkerService } from './worker.service';

@ApiTags('Workers')
@ApiBearerAuth('jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ROLE.SUPER_ADMIN)
@Controller('workers')
export class WorkerController {
  constructor(private readonly workerService: WorkerService) {}

  @Get()
  @ApiOperation({ summary: 'List workers' })
  async findAll(@Query() query: GetWorkersDto) {
    return this.workerService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get worker by ID' })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.workerService.findById(id);
  }
}
