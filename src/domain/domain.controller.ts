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
import { InjectRepository } from '@nestjs/typeorm';
import { CurrentUser } from 'src/auth/decorators/current-user.decorator';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { UpdateDomainDto } from 'src/domain/dto/update-domain.dto';
import { ROLE } from 'src/role/role.constant';
import { User } from 'src/user/entities/user.entity';
import { Repository } from 'typeorm';
import { DomainService } from './domain.service';
import { CreateDomainDto } from './dto/create-domain.dto';
import { GetDomainsDto } from './dto/get-domains.dto';
import { Domain } from './entities/domain.entity';

@ApiTags('Domains')
@ApiBearerAuth('jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('domains')
export class DomainController {
  constructor(
    private readonly domainService: DomainService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new domain' })
  @ApiResponse({ status: 201, description: 'Domain created successfully', type: Domain })
  async create(
    @Body() createDomainDto: CreateDomainDto,
    @CurrentUser() user: User,
  ) {
    return await this.domainService.create(createDomainDto, user);
  }

  @Get()
  @Roles(
    ROLE.MANAGER,
    ROLE.ASSISTANT,
    ROLE.TEAM_LEADER,
    ROLE.VICE_TEAM_LEADER,
    ROLE.DOMAIN_BUYER,
    ROLE.SALE,
    ROLE.SUPER_ADMIN,
  )
  @ApiOperation({ summary: 'Get all domains' })
  @ApiResponse({ status: 200, description: 'List of domains', type: [Domain] })
  async findAll(@Query() query: GetDomainsDto, @CurrentUser() user: User) {
    // Load role từ database vì @CurrentUser() không có relation role
    const userWithRole = await this.userRepository.findOne({
      where: { id: user.id },
      relations: ['role'],
    });
    const userRole = userWithRole?.role?.roleName;

    // Leader và Vice Leader: chỉ lấy domain thuộc các team của mình
    if (userRole === ROLE.TEAM_LEADER || userRole === ROLE.VICE_TEAM_LEADER) {
      return await this.domainService.findAllOfMyTeam({
        ...query,
        userId: user.id,
      });
    }

    // SALE: chỉ lấy domain assign cho mình
    if (userRole === ROLE.SALE) {
      return await this.domainService.findDomainAssignToMeWithPagination(
        {
          ...query,
        },
        user,
      );
    }

    // Các role khác (MANAGER, ASSISTANT, DOMAIN_BUYER, SUPER_ADMIN): lấy all
    return await this.domainService.findWithPagination({
      ...query,
    });
  }

  @Get('/of-all-my-team')
  @ApiOperation({
    summary: 'Lấy tất cả domain thuộc những team mà tôi là leader',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách domain thuộc những team mà tôi là leader',
    type: [Domain],
  })
  async findAllOfAllMyTeam(
    @Query() query: GetDomainsDto,
    @CurrentUser() user: User,
  ) {
    return await this.domainService.findAllOfMyTeam({
      ...query,
      userId: user.id,
    });
  }

  @Get('/assign-to-me')
  @ApiOperation({ summary: 'Get all domains assign to me' })
  @ApiResponse({ status: 200, description: 'List of domains assign to me', type: [Domain] })
  async findDomainAssignToMeWithPagination(
    @Query() query: GetDomainsDto,
    @CurrentUser() user: User,
  ) {
    return await this.domainService.findDomainAssignToMeWithPagination(
      {
        ...query,
      },
      user,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get domain by ID' })
  @ApiResponse({ status: 200, description: 'Domain detail', type: Domain })
  @ApiResponse({ status: 404, description: 'Domain not found' })
  async findOne(@Param('id') id: string) {
    return await this.domainService.findOne(+id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update domain by ID' })
  @ApiResponse({ status: 200, description: 'Domain updated', type: Domain })
  async update(
    @Param('id') id: string,
    @Body() updateDomainDto: UpdateDomainDto,
    @CurrentUser() user: User,
  ) {
    //
    return await this.domainService.update(+id, updateDomainDto, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete domain by ID' })
  @ApiResponse({ status: 200, description: 'Domain deleted' })
  async delete(@Param('id') id: string, @CurrentUser() user: User) {
    return await this.domainService.remove(+id, user.id);
  }
}
