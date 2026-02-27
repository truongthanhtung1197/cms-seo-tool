import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { Column, Entity } from 'typeorm';

@Entity('workers')
export class Worker extends BaseEntity {
  @ApiProperty({ example: 'worker-vps-a' })
  @Expose()
  @Column({ name: 'name', type: 'varchar', length: 255 })
  name: string;

  @ApiProperty({ example: '10.0.0.2' })
  @Expose()
  @Column({ name: 'vps_ip', type: 'varchar', length: 45 })
  vpsIp: string;

  @ApiProperty({ example: 'offline' })
  @Expose()
  @Column({ name: 'status', type: 'varchar', length: 20, default: 'offline' })
  status: string;

  @ApiProperty({ example: 3 })
  @Expose()
  @Column({ name: 'max_threads', type: 'int', default: 3 })
  maxThreads: number;

  @ApiProperty({ example: 0 })
  @Expose()
  @Column({ name: 'current_threads', type: 'int', default: 0 })
  currentThreads: number;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'last_heartbeat', type: 'datetime', nullable: true })
  lastHeartbeat: Date | null;
}
