import { MigrationInterface, QueryRunner, Table, TableColumn } from 'typeorm';

export class CreateUserReviewsTable1749622793000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'user_reviews',
        columns: [
          new TableColumn({
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          }),
          new TableColumn({
            name: 'reviewer_id',
            type: 'bigint',
            isNullable: false,
          }),
          new TableColumn({
            name: 'user_id',
            type: 'bigint',
            isNullable: false,
          }),
          new TableColumn({
            name: 'rating',
            type: 'smallint',
            isNullable: false,
          }),
          new TableColumn({
            name: 'comment',
            type: 'text',
            isNullable: true,
            default: null,
          }),
          new TableColumn({
            name: 'is_public',
            type: 'boolean',
            default: true,
          }),
          new TableColumn({
            name: 'created_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          }),
          new TableColumn({
            name: 'updated_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
            onUpdate: 'CURRENT_TIMESTAMP',
          }),
          new TableColumn({
            name: 'deleted_at',
            type: 'datetime',
            isNullable: true,
            default: null,
          }),
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('user_reviews');
  }
}
