import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { Column, Entity } from 'typeorm';

@Entity('proxies')
export class Proxy extends BaseEntity {
  @ApiProperty({ example: '192.168.1.1' })
  @Expose()
  @Column({ name: 'host', type: 'varchar', length: 255 })
  host: string;

  @ApiProperty({ example: 8080 })
  @Expose()
  @Column({ name: 'port', type: 'int' })
  port: number;

  @ApiPropertyOptional({ example: 'user' })
  @Expose()
  @Column({ name: 'username', type: 'varchar', length: 255, nullable: true })
  username: string | null;

  @Column({ name: 'password', type: 'varchar', length: 255, nullable: true })
  @Exclude()
  password: string | null;

  @ApiProperty({ example: 'http' })
  @Expose()
  @Column({ name: 'protocol', type: 'varchar', length: 10, default: 'http' })
  protocol: string;

  @ApiPropertyOptional({ example: 'VN' })
  @Expose()
  @Column({ name: 'country', type: 'varchar', length: 10, nullable: true })
  country: string | null;

  @ApiProperty({ example: 'datacenter' })
  @Expose()
  @Column({ name: 'type', type: 'varchar', length: 20, default: 'datacenter' })
  type: string;

  @ApiProperty({ example: 'active' })
  @Expose()
  @Column({ name: 'status', type: 'varchar', length: 20, default: 'active' })
  status: string;

  @ApiProperty({ example: 0 })
  @Expose()
  @Column({ name: 'fail_count', type: 'int', default: 0 })
  failCount: number;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'last_used_at', type: 'datetime', nullable: true })
  lastUsedAt: Date | null;
}
