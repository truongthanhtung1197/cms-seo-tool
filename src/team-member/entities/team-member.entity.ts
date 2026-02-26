import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum } from 'class-validator';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { TEAM_MEMBER_ROLE } from 'src/shared/constants/team.constant';
import { Team } from 'src/team/entities/team.entity';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

@Entity('team_members')
export class TeamMember extends BaseEntity {
  @ApiProperty({ example: TEAM_MEMBER_ROLE.MEMBER, enum: TEAM_MEMBER_ROLE })
  @Expose()
  @IsEnum(TEAM_MEMBER_ROLE)
  @Column({ nullable: false, type: 'enum', enum: TEAM_MEMBER_ROLE })
  role: TEAM_MEMBER_ROLE;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ nullable: false, type: 'bigint', name: 'team_id' })
  teamId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ nullable: false, type: 'bigint', name: 'user_id' })
  userId: number;

  @ApiProperty({ example: '2025-01-01T00:00:00.000Z' })
  @Expose()
  @Column({ nullable: false, type: 'datetime', name: 'join_at' })
  joinAt: Date;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiPropertyOptional({ type: () => Team })
  @Expose()
  @ManyToOne(() => Team, (team) => team.id)
  @JoinColumn({ name: 'team_id' })
  team: Team;
}
