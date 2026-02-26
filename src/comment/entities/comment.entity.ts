import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';

@Entity('comments')
export class Comment extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ nullable: false, name: 'order_id', type: 'bigint' })
  orderId: number;

  @ApiProperty({ example: 'This is a comment' })
  @Expose()
  @Column({ nullable: false, name: 'content', type: 'text' })
  content: string;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'user_id', nullable: true, default: null, type: 'bigint' })
  userId: number | null;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'parent_id', nullable: true, default: null, type: 'bigint' })
  parentId: number | null;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiPropertyOptional({ type: () => Comment })
  @Expose()
  @ManyToOne(() => Comment, (comment) => comment.id)
  @JoinColumn({ name: 'parent_id' })
  parent: Comment;

  @ApiPropertyOptional({ type: () => [FileRelation] })
  @Expose()
  @OneToMany(() => FileRelation, (relation) => relation.comment)
  fileRelations: FileRelation[];

  @ApiPropertyOptional({ type: () => [Comment] })
  @Expose()
  @OneToMany(() => Comment, (comment) => comment.parent)
  childrens: Comment[];
}
