import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { DomainOrder } from 'src/domain-order/entities/domain-order.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import {
  DOMAIN_STATUS,
  DOMAIN_TYPE,
} from 'src/shared/constants/domain.constant';
import { Team } from 'src/team/entities/team.entity';
import { UserDomain } from 'src/user-domain/entities/user-domain.entity';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';

@Entity('domains')
export class Domain extends BaseEntity {
  @ApiProperty({ example: 'example.com' })
  @Expose()
  @Column({ nullable: false })
  name: string;

  @ApiProperty({ example: DOMAIN_STATUS.SEOING, enum: DOMAIN_STATUS })
  @Expose()
  @Column({
    type: 'enum',
    enum: DOMAIN_STATUS,
    default: DOMAIN_STATUS.SEOING,
  })
  status: DOMAIN_STATUS;

  @ApiPropertyOptional({ example: 1 })
  @Column({ name: 'domain_order_id', nullable: true, default: null })
  domainOrderId: number | null;

  @ApiProperty({ example: DOMAIN_TYPE.NORMAL, enum: DOMAIN_TYPE })
  @Expose()
  @Column({
    type: 'enum',
    enum: DOMAIN_TYPE,
    nullable: false,
  })
  type: DOMAIN_TYPE;

  @ApiProperty({ example: 1000000 })
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  price: number;

  @ApiProperty({ example: 5000000 })
  @Column({ type: 'decimal', precision: 13, scale: 2, default: 0 })
  budget: number;

  @ApiProperty({ example: 2000000 })
  @Expose()
  @Column({
    name: 'spent_amount',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
  })
  spentAmount: number;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'team_id', nullable: true, default: null })
  teamId: number | null;

  @ApiPropertyOptional({ type: () => Team })
  @Expose()
  @ManyToOne(() => Team, (team) => team.domains)
  @JoinColumn({ name: 'team_id' })
  team: Team;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'user_id', nullable: true, default: null })
  userId: number | null;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.domains)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiPropertyOptional({ type: () => [UserDomain] })
  @Expose()
  @OneToMany(() => UserDomain, (userDomain) => userDomain.domain)
  userDomains: UserDomain[];

  @ApiPropertyOptional({ type: () => DomainOrder })
  @Expose()
  @ManyToOne(() => DomainOrder, (domainOrder) => domainOrder.domains)
  @JoinColumn({ name: 'domain_order_id' })
  domainOrder: DomainOrder;
}
