import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ROLE } from 'src/role/role.constant';
import { UpdateToolDto } from './dto/update-tool.dto';
import { ToolService } from './tool.service';

@ApiTags('Tools')
@ApiBearerAuth('jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ROLE.SUPER_ADMIN)
@Controller('tools')
export class ToolController {
  constructor(private readonly toolService: ToolService) {}

  @Get()
  @ApiOperation({ summary: 'List all tools' })
  async findAll() {
    return this.toolService.findAll();
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update tool (toggle active, name, description)' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateToolDto,
  ) {
    return this.toolService.update(id, dto);
  }
}
