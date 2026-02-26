import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from 'src/auth/decorators/current-user.decorator';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { GetServiceDto } from 'src/service/dto/get-service.dto';
import { Service } from 'src/service/entities/service.entity';
import { User } from 'src/user/entities/user.entity';
import { CreateServiceDto } from './dto/create-service.dto';
import {
  UpdateMultipleServiceStatusDto,
  UpdateServiceDto,
} from './dto/update-service.dto';
import { ServiceService } from './service.service';

@ApiTags('Services')
@ApiBearerAuth('jwt')
@UseGuards(JwtAuthGuard)
@Controller('services')
export class ServiceController {
  constructor(private readonly serviceService: ServiceService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new service' })
  @ApiResponse({
    status: 201,
    description: 'Service created successfully',
    type: Service,
  })
  async create(
    @Body() createServiceDto: CreateServiceDto,
    @CurrentUser() user: User,
  ) {
    return await this.serviceService.create(createServiceDto, user.id);
  }

  // @Post('import')
  // @UseInterceptors(FileInterceptor('file'))
  // async uploadFile(
  //   @UploadedFile() file: Express.Multer.File,
  //   @CurrentUser() user: User,
  // ) {
  //   const userId = user.id;
  //   const services = await this.serviceService.parseServiceExcel(file.buffer);
  //   return await this.serviceService.enqueueImportJob(services, userId);
  // }

  @Get()
  @ApiOperation({ summary: 'Get all services' })
  @ApiResponse({
    status: 200,
    description: 'List of services',
    type: [Service],
  })
  findAll(@Query() query: GetServiceDto, @CurrentUser() user: User) {
    return this.serviceService.findWithPagination({
      ...query,
      currentUser: user,
    });
  }

  @Get('/my-services')
  @ApiOperation({ summary: 'Get all my services' })
  @ApiResponse({
    status: 200,
    description: 'List of my services',
    type: [Service],
  })
  findAllMyServices(@Query() query: GetServiceDto, @CurrentUser() user: User) {
    return this.serviceService.findWithPagination({
      ...query,
      currentUser: user,
      isMyService: true,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get service by ID' })
  @ApiResponse({ status: 200, description: 'Service detail', type: Service })
  @ApiResponse({ status: 404, description: 'Service not found' })
  async findOne(@Param('id') id: string) {
    return await this.serviceService.findOne(+id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update service by ID' })
  @ApiResponse({ status: 200, description: 'Service updated', type: Service })
  async update(
    @Param('id') id: string,
    @Body() updateServiceDto: UpdateServiceDto,
    @CurrentUser() user: User,
  ) {
    const data = await this.serviceService.update(
      +id,
      updateServiceDto,
      user.id,
    );
    return { success: true, data };
  }

  @Patch('status/multiple')
  @ApiOperation({ summary: 'Update multiple service status' })
  @ApiResponse({ status: 200, description: 'Services status updated' })
  async updateMultipleStatus(
    @Body() updateServiceDto: UpdateMultipleServiceStatusDto,
  ) {
    const data =
      await this.serviceService.updateMultipleStatus(updateServiceDto);
    return { success: true, data };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete service by ID' })
  @ApiResponse({ status: 200, description: 'Service deleted' })
  async delete(@Param('id') id: string) {
    const data = await this.serviceService.remove(+id);
    return { success: true, data };
  }
}
