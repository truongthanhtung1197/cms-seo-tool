import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { nanoid } from 'nanoid';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { File } from 'src/file/entities/file.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { WITHDRAWAL_STATUS } from 'src/shared/constants/wallet.constant';
import { User } from 'src/user/entities/user.entity';
import {
  BeforeInsert,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { Wallet } from './wallet.entity';

@Entity('withdrawal_requests')
export class WithdrawalRequest extends BaseEntity {
  @ApiProperty({ example: 'WD-20260210-A1B2C3' })
  @Expose()
  @Column({ name: 'code', type: 'varchar', unique: true })
  code: string;

  @BeforeInsert()
  generateCode() {
    const id = nanoid(15).toUpperCase();
    this.code = `WD-${id}`;
  }

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'wallet_id' })
  walletId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'user_id' })
  userId: number;

  @ApiProperty({ example: 500000 })
  @Expose()
  @Column({
    name: 'amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  @Type(() => Number)
  amount: number;

  @ApiPropertyOptional({ example: 'Rut tien thang 2' })
  @Expose()
  @Column({ name: 'note', type: 'text', nullable: true })
  note: string | null;

  @ApiProperty({
    example: WITHDRAWAL_STATUS.PENDING,
    enum: WITHDRAWAL_STATUS,
  })
  @Expose()
  @Column({
    name: 'status',
    type: 'text',
    default: WITHDRAWAL_STATUS.PENDING,
  })
  status: WITHDRAWAL_STATUS;

  @ApiProperty({ example: 'Vietcombank' })
  @Expose()
  @Column({ name: 'bank_name', type: 'varchar' })
  bankName: string;

  @ApiProperty({ example: '1234567890' })
  @Expose()
  @Column({ name: 'bank_number', type: 'varchar' })
  bankNumber: string;

  @ApiProperty({ example: 'NGUYEN VAN A' })
  @Expose()
  @Column({ name: 'bank_name_in_card', type: 'varchar' })
  bankNameInCard: string;

  @ApiPropertyOptional({ example: 'TRC20-address' })
  @Expose()
  @Column({ name: 'usdt', type: 'varchar', nullable: true })
  usdt: string | null;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'reviewed_by', nullable: true })
  reviewedBy: number | null;

  @ApiPropertyOptional({ example: '2026-02-07T00:00:00.000Z' })
  @Expose()
  @Column({ name: 'reviewed_at', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @ApiPropertyOptional({ example: 'Thong tin ngan hang khong hop le' })
  @Expose()
  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason: string | null;

  @ApiPropertyOptional({ type: () => Wallet })
  @Expose()
  @ManyToOne(() => Wallet, (wallet) => wallet.withdrawalRequests)
  @JoinColumn({ name: 'wallet_id' })
  wallet: Wallet;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'reviewed_by' })
  reviewer: User;

  @ApiPropertyOptional({ type: () => [FileRelation] })
  @Expose()
  @OneToMany(() => FileRelation, (relation) => relation.withdrawalRequest)
  fileRelations: FileRelation[];

  get billFiles(): File[] {
    return this.fileRelations?.map((r) => r.file) || [];
  }
}
