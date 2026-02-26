import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { Comment } from 'src/comment/entities/comment.entity';
import { DomainOrder } from 'src/domain-order/entities/domain-order.entity';
import { File } from 'src/file/entities/file.entity';
import { Order } from 'src/order/entities/order.entity';
import { Service } from 'src/service/entities/service.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { WithdrawalRequest } from 'src/wallet/entities/withdrawal-request.entity';
import { FILE_RELATION_TYPE } from 'src/shared/constants/file.constant';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToOne } from 'typeorm';

@Entity('file_relations')
export class FileRelation extends BaseEntity {
  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ nullable: true, default: null, name: 'file_id' })
  fileId: number;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ nullable: true, default: null, name: 'related_id' })
  relatedId: number;

  @ApiProperty({
    example: FILE_RELATION_TYPE.COMPLETE_ORDER_BILL,
    enum: FILE_RELATION_TYPE,
  })
  @Expose()
  @Column({
    nullable: false,
    type: 'enum',
    enum: FILE_RELATION_TYPE,
    name: 'related_type',
  })
  relatedType: FILE_RELATION_TYPE;

  @ApiPropertyOptional({ type: () => File })
  @Expose()
  @ManyToOne(() => File, (file) => file.id)
  @JoinColumn({ name: 'file_id' })
  file: File;

  @ApiPropertyOptional({ type: () => Order })
  @Expose()
  @ManyToOne(() => Order, (order) => order.id)
  @JoinColumn({ name: 'related_id' })
  order: Order;

  @ApiPropertyOptional({ type: () => Comment })
  @Expose()
  @OneToOne(() => Comment, (comment) => comment.id)
  @JoinColumn({ name: 'related_id' })
  comment: Comment;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @OneToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'related_id' })
  user: User;

  @ApiPropertyOptional({ type: () => DomainOrder })
  @Expose()
  @ManyToOne(() => DomainOrder, (domainOrder) => domainOrder.fileRelations)
  @JoinColumn({ name: 'related_id' })
  domainOrder: DomainOrder;

  @ApiPropertyOptional({ type: () => Service })
  @Expose()
  @ManyToOne(() => Service, (service) => service.fileRelations)
  @JoinColumn({ name: 'related_id' })
  service: Service;

  @ApiPropertyOptional({ type: () => WithdrawalRequest })
  @Expose()
  @ManyToOne(() => WithdrawalRequest, (wr) => wr.fileRelations)
  @JoinColumn({ name: 'related_id' })
  withdrawalRequest: WithdrawalRequest;
}
