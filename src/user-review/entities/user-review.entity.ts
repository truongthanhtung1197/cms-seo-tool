import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { User } from 'src/user/entities/user.entity';
import { Order } from 'src/order/entities/order.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

@Entity('user_reviews')
export class UserReview extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'reviewer_id', type: 'bigint', nullable: false })
  reviewerId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'user_id', type: 'bigint', nullable: false })
  userId: number;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'order_id', type: 'bigint', nullable: true })
  orderId?: number | null;

  @ApiProperty({ example: 5 })
  @Expose()
  @Column({ type: 'smallint', nullable: false })
  rating: number;

  @ApiPropertyOptional({ example: 'Great service!' })
  @Expose()
  @Column({ type: 'text', nullable: true })
  comment: string;

  @ApiProperty({ example: true })
  @Expose()
  @Column({ name: 'is_public', type: 'boolean', default: true })
  isPublic: boolean;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.reviewsReceived)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.reviewsGiven)
  @JoinColumn({ name: 'reviewer_id' })
  reviewer: User;

  @ApiPropertyOptional({ type: () => Order })
  @Expose()
  @ManyToOne(() => Order, { nullable: true })
  @JoinColumn({ name: 'order_id' })
  order?: Order | null;
}
