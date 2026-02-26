import { MigrationInterface, QueryRunner, Table, TableColumn } from 'typeorm';

export class CreateComplimentariesTable1744697056308
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'complimentaries',
        columns: [
          new TableColumn({
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          }),
          new TableColumn({
            name: 'name',
            type: 'varchar',
            isNullable: true,
            default: null,
          }),
          new TableColumn({
            name: 'service_id',
            type: 'bigint',
            isNullable: true,
            default: null,
          }),
          new TableColumn({
            name: 'domain_id',
            type: 'bigint',
            isNullable: true,
            default: null,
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
    await queryRunner.dropTable('complimentaries');
  }
}
