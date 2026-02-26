import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

@Entity('notifications')
export class Notification extends BaseEntity {
  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'sender_id', type: 'bigint', nullable: true, default: null })
  senderId: number | null;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'receiver_id', type: 'bigint', nullable: false })
  receiverId: number;

  @ApiProperty({ example: 'You have a new notification' })
  @Expose()
  @Column({ name: 'message', type: 'text', nullable: false })
  message: string;

  @ApiPropertyOptional({ example: 'ORDER_UPDATE' })
  @Expose()
  @Column({ name: 'type', type: 'varchar', length: 255, nullable: true })
  type: string;

  @ApiPropertyOptional({ example: '2025-01-01T00:00:00.000Z' })
  @Expose()
  @Column({ name: 'read_at', type: 'timestamp', nullable: true, default: null })
  readAt: Date | null;

  @ApiPropertyOptional({ example: { orderId: 1, status: 'COMPLETED' } })
  @Expose()
  @Column({ name: 'metadata', type: 'json', nullable: true, default: null })
  metadata: any;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'sender_id' })
  sender: User | null;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'receiver_id' })
  receiver: User;
}
