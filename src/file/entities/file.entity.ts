import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { Column, Entity, OneToMany } from 'typeorm';

@Entity('files')
export class File extends BaseEntity {
  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ nullable: true, default: null })
  user_id: number;

  @ApiProperty({ example: '/uploads/file.pdf' })
  @Expose()
  @Column({ nullable: false })
  path: string;

  @ApiPropertyOptional({ example: 'document.pdf' })
  @Expose()
  @Column({ nullable: true, default: null })
  name: string;

  @ApiPropertyOptional({ example: 'File description' })
  @Expose()
  @Column({ nullable: true, default: null })
  description: string;

  @ApiPropertyOptional({ type: () => [FileRelation] })
  @Expose()
  @OneToMany(() => FileRelation, (relation) => relation.file)
  relations: FileRelation[];
}
