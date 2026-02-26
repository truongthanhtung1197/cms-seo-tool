import { InjectQueue } from '@nestjs/bull';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bull';
import * as ExcelJS from 'exceljs';
import { omit } from 'lodash';
import { Complimentary } from 'src/complimentary/entities/complimentary.entity';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { File } from 'src/file/entities/file.entity';
import { OrderDetail } from 'src/order-detail/entities/order-detail.entity';
import { GetServiceDto } from 'src/service/dto/get-service.dto';
import { FILE_RELATION_TYPE } from 'src/shared/constants/file.constant';
import { ORDER_STATUS } from 'src/shared/constants/order.constant';
import {
  SERVICE_HEADER_KEY_MAP,
  SERVICE_NUMBER_FIELDS,
  SERVICE_STATUS,
} from 'src/shared/constants/service.constant';
import { AbstractTransactionService } from 'src/shared/services/abstract-transaction.service';
import { User } from 'src/user/entities/user.entity';
import { DataSource, Repository } from 'typeorm';
import { CreateServiceDto } from './dto/create-service.dto';
import {
  UpdateMultipleServiceStatusDto,
  UpdateServiceDto,
} from './dto/update-service.dto';
import { Service } from './entities/service.entity';

@Injectable()
export class ServiceService extends AbstractTransactionService {
  constructor(
    @InjectDataSource() dataSource: DataSource,
    @InjectRepository(Service)
    private serviceRepository: Repository<Service>,
    @InjectRepository(OrderDetail)
    private orderDetailRepository: Repository<OrderDetail>,
    @InjectRepository(File)
    private fileRepository: Repository<File>,
    @InjectRepository(FileRelation)
    private fileRelationRepository: Repository<FileRelation>,
    @InjectQueue('import-queue') private importQueue: Queue,
  ) {
    super(dataSource);
  }

  /**
   * Validate that the file exists and belongs to the user
   */
  private async validateImageOwnership(
    imageId: number,
    userId: number,
  ): Promise<void> {
    const file = await this.fileRepository.findOne({
      where: { id: imageId, user_id: userId },
    });
    if (!file) {
      throw new BadRequestException('File not found or not owned by user');
    }
  }

  async findWithPagination({
    page = 1,
    limit = 10,
    search,
    status,
    isMyService,
    currentUser,
    partnerId,
    sortBy = 'createdAt',
    sortOrder = 'DESC',
  }: GetServiceDto & { isMyService?: boolean; currentUser: User }) {
    const queryBuilder = this.serviceRepository
      .createQueryBuilder('service')
      .orderBy(`service.${sortBy}`, sortOrder)
      .leftJoinAndSelect('service.user', 'user')
      .leftJoinAndSelect('service.complimentaries', 'complimentaries')
      .leftJoinAndSelect(
        'service.fileRelations',
        'fileRelations',
        'fileRelations.relatedType = :relType AND fileRelations.relatedId = service.id',
        { relType: FILE_RELATION_TYPE.SERVICE },
      )
      .leftJoinAndSelect('fileRelations.file', 'file')
      .andWhere('user.lockedAt IS NULL')
      .andWhere('user.deletedAt IS NULL');

    if (status) {
      queryBuilder.andWhere('service.status IN (:...status)', { status });
    }

    if (isMyService) {
      queryBuilder.andWhere('service.userId = :userId', {
        userId: currentUser.id,
      });
    }

    if (partnerId && !!Number(partnerId)) {
      queryBuilder.andWhere('service.userId = :userId', {
        userId: partnerId,
      });
    }

    if (search) {
      queryBuilder.andWhere('service.name LIKE :search', {
        search: `%${search?.trim()}%`,
      });
    }

    queryBuilder.skip((Number(page) - 1) * Number(limit)).take(limit);

    const [services, total] = await queryBuilder.getManyAndCount();

    return {
      data: services,
      total,
      limit,
      page,
    };
  }

  async findOne(id: number) {
    const service = await this.serviceRepository
      .createQueryBuilder('service')
      .leftJoinAndSelect('service.complimentaries', 'complimentaries')
      .leftJoinAndSelect('service.user', 'user')
      .leftJoinAndSelect(
        'service.fileRelations',
        'fileRelations',
        'fileRelations.relatedType = :relType AND fileRelations.relatedId = service.id',
        { relType: FILE_RELATION_TYPE.SERVICE },
      )
      .leftJoinAndSelect('fileRelations.file', 'file')
      .where('service.id = :id', { id })
      .getOne();

    if (!service) {
      throw new NotFoundException('Service not found');
    }
    return service;
  }

  async create(createServiceDto: CreateServiceDto, userId: number) {
    const { complimentaries, imageId, ...serviceData } = createServiceDto;

    // Validate image ownership before transaction
    if (imageId) {
      await this.validateImageOwnership(imageId, userId);
    }

    return this.executeInTransaction(async (queryRunner, manager) => {
      const newService = manager.create(Service, {
        ...serviceData,
        price: serviceData.price || 0,
        discount: serviceData.discount || 0,
        status: SERVICE_STATUS.PENDING,
        userId,
      });

      const savedService = await manager.save(newService);

      // Create complimentaries
      if (complimentaries && complimentaries.length > 0) {
        const complimentaryData = complimentaries.map((complimentary) => ({
          name: complimentary,
          serviceId: savedService.id,
        }));
        await manager.save(Complimentary, complimentaryData);
      }

      // Create file relation for image
      if (imageId) {
        await manager.save(FileRelation, {
          fileId: imageId,
          relatedId: savedService.id,
          relatedType: FILE_RELATION_TYPE.SERVICE,
        });
      }

      return {
        serviceId: savedService.id,
      };
    });
  }

  async enqueueImportJob(services: CreateServiceDto[], userId: number) {
    try {
      const batchSize = 1000;
      for (let i = 0; i < services.length; i += batchSize) {
        const chunk = services.slice(i, i + batchSize);
        await this.importQueue.add(
          'import-services-job',
          {
            services: chunk,
            userId,
          },
          {
            attempts: 2,
            backoff: 5000,
            removeOnComplete: true,
            timeout: 30000,
          },
        );
      }

      return { success: true, message: 'JOB_ENQUEUED' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }

  async parseServiceExcel(buffer: Buffer): Promise<CreateServiceDto[]> {
    try {
      const workbook = new ExcelJS.Workbook();
      const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
      await workbook.xlsx.load(nodeBuffer as any);

      const worksheet = workbook.getWorksheet(1);
      if (!worksheet) throw new Error('Không tìm thấy sheet đầu tiên');

      const headerRow = worksheet.getRow(1);
      const headerValues = headerRow.values;

      if (!headerValues) {
        throw new Error('Không tìm thấy dòng tiêu đề trong Excel');
      }

      let headers: string[];
      if (Array.isArray(headerValues)) {
        headers = headerValues
          .slice(1)
          .filter((val): val is string | number => val != null)
          .map((val) => String(val).trim());
      } else {
        throw new Error('Không tìm thấy dòng tiêu đề hợp lệ trong Excel');
      }

      const result: CreateServiceDto[] = [];

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber <= 1) return; // Bỏ qua header

        const rowValues = Array.isArray(row.values) ? row.values.slice(1) : [];
        const rowData: any = {};

        headers.forEach((headerLabel, index) => {
          const key = SERVICE_HEADER_KEY_MAP[headerLabel];
          if (!key) return;

          let value: any = rowValues[index];

          // Xử lý hyperlink object
          if (
            value &&
            typeof value === 'object' &&
            'text' in value &&
            'hyperlink' in value
          ) {
            value = value.text?.trim();
          }

          // Xử lý formula object
          if (
            value &&
            typeof value === 'object' &&
            'formula' in value &&
            'result' in value
          ) {
            value = value.result;
          }

          // Nếu là string → trim
          if (typeof value === 'string') {
            value = value.trim();
          }

          // Xử lý number fields
          if (SERVICE_NUMBER_FIELDS.includes(key)) {
            rowData[key] =
              value !== '' && value !== undefined ? Number(value) : 0;
          }
          // Xử lý complimentaries
          else if (key === 'complimentaries') {
            rowData[key] = value
              ? String(value)
                  .split('|')
                  .map((v) => v.trim())
                  .filter(Boolean)
              : undefined;
          }
          // Các loại khác giữ nguyên
          else {
            rowData[key] = value;
          }
        });

        if (rowData.name) {
          result.push(rowData as CreateServiceDto);
        }
      });

      return result;
    } catch (error) {
      console.error(error);
      throw new BadRequestException('Lỗi định dạng file');
    }
  }

  async importService(services: CreateServiceDto[], userId: number) {
    for (const service of services) {
      try {
        const { complimentaries, ...serviceData } = service;
        const newService = this.serviceRepository.create({
          ...omit(serviceData, ['id']),
          price: service.price || 0,
          discount: service.discount || 0,
          userId: userId,
        });
        await this.serviceRepository.save(newService);
      } catch (error) {
        // Skip failed imports
      }
    }
  }

  async update(
    serviceId: number,
    updateServiceDto: UpdateServiceDto,
    userId: number,
  ) {
    const { complimentaries, imageId, ...serviceData } = updateServiceDto;

    // Validate new image if provided
    if (imageId !== undefined && imageId !== null) {
      await this.validateImageOwnership(imageId, userId);
    }

    return this.executeInTransaction(async (queryRunner, manager) => {
      const service = await manager.findOneBy(Service, { id: serviceId });

      if (!service) {
        throw new NotFoundException('Service not found');
      }

      // Handle complimentaries
      if (complimentaries && complimentaries.length > 0) {
        await manager.softDelete(Complimentary, { serviceId: serviceId });
        const complimentaryData = complimentaries.map((complimentary) => ({
          name: complimentary,
          serviceId: serviceId,
        }));
        await manager.save(Complimentary, complimentaryData);
      }

      // Handle image update
      if (imageId !== undefined) {
        // Soft-delete existing relation
        await manager.softDelete(FileRelation, {
          relatedId: serviceId,
          relatedType: FILE_RELATION_TYPE.SERVICE,
        });

        // Create new relation if imageId is not null
        if (imageId !== null) {
          await manager.save(FileRelation, {
            fileId: imageId,
            relatedId: serviceId,
            relatedType: FILE_RELATION_TYPE.SERVICE,
          });
        }
      }

      const updated = manager.merge(Service, service, serviceData);
      await manager.save(updated);

      return await this.findOne(serviceId);
    });
  }

  async updateMultipleStatus(updateServiceDto: UpdateMultipleServiceStatusDto) {
    const { ids, status } = updateServiceDto;

    return this.executeInTransaction(async (queryRunner, manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(Service)
        .set({ status })
        .whereInIds(ids)
        .execute();

      return {
        success: true,
        affected: result.affected ?? 0,
        message: 'Services status updated successfully',
      };
    });
  }

  async remove(serviceId: number) {
    const service = await this.serviceRepository.findOneBy({ id: serviceId });
    if (!service) {
      throw new NotFoundException('Service not found');
    }

    // kiểm tra xem tất cả đơn hàng của dịch vụ này đã được hoàn thành
    const orderDetails = await this.orderDetailRepository.find({
      where: { serviceId: serviceId },
      relations: ['order'],
    });

    // Các trạng thái được coi là đã hoàn tất
    const finalStatuses = [
      ORDER_STATUS.CONFIRMED_COMPLETION_BY_MANAGER,
      ORDER_STATUS.CANCELLED_BY_MANAGER,
      ORDER_STATUS.CANCELLED_BY_SALE,
      ORDER_STATUS.REJECTED_BY_TEAM_LEADER,
    ];

    // Kiểm tra xem có orderDetail nào có order chưa ở trạng thái hoàn tất không
    const hasIncompleteOrders = orderDetails.find(
      (orderDetail) => !finalStatuses.includes(orderDetail.order?.status),
    );

    if (hasIncompleteOrders) {
      throw new ForbiddenException(
        `Không thể xóa dịch vụ này vì vẫn còn đơn hàng chưa hoàn thành. Một trong số đó có đơn hàng ${hasIncompleteOrders?.order?.orderCode}`,
      );
    }

    // Soft-delete file relation
    await this.fileRelationRepository.softDelete({
      relatedId: serviceId,
      relatedType: FILE_RELATION_TYPE.SERVICE,
    });

    await this.serviceRepository.softDelete({
      id: serviceId,
    });
    return {
      id: serviceId,
      success: true,
      message: 'Service deleted successfully',
    };
  }
}
