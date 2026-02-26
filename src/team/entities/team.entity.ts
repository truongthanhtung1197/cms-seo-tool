import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { Domain } from 'src/domain/entities/domain.entity';
import { Order } from 'src/order/entities/order.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { TeamMember } from 'src/team-member/entities/team-member.entity';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';

@Entity('teams')
export class Team extends BaseEntity {
  @ApiProperty({ example: 'Team Alpha' })
  @Expose()
  @Column({ nullable: false, type: 'varchar' })
  name: string;

  @ApiPropertyOptional({ example: 'team-alpha' })
  @Expose()
  @Column({ nullable: true, default: null, type: 'varchar' })
  key?: string;

  @ApiPropertyOptional({ example: 'Team description' })
  @Expose()
  @Column({ nullable: true, default: null, type: 'varchar' })
  description: string;

  @ApiPropertyOptional({ example: '123456789' })
  @Expose()
  @Column({
    nullable: true,
    default: null,
    type: 'varchar',
    name: 'telegram_id',
  })
  telegramId: string;

  @ApiPropertyOptional({ example: '987654321' })
  @Expose()
  @Column({
    nullable: true,
    type: 'varchar',
    name: 'telegram_thread_id',
  })
  telegramThreadId?: string | null;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ nullable: false, type: 'bigint', name: 'owner_id' })
  ownerId: number;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @ApiPropertyOptional({ type: () => [TeamMember] })
  @Expose()
  @OneToMany(() => TeamMember, (teamMember) => teamMember.team)
  teamMembers: TeamMember[];

  @ApiPropertyOptional({ type: () => [Domain] })
  @Expose()
  @OneToMany(() => Domain, (domain) => domain.team)
  domains: Domain[];

  @ApiPropertyOptional({ type: () => [Order] })
  @OneToMany(() => Order, (order) => order.team)
  orders: Order[];
}
