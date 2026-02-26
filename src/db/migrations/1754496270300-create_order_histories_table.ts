import { MigrationInterface, QueryRunner, Table, TableColumn } from 'typeorm';

export class CreateOrderHistoriesTable1754496270300
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'order_histories',
        columns: [
          new TableColumn({
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          }),
          new TableColumn({
            name: 'order_id',
            type: 'bigint',
            isNullable: false,
          }),
          new TableColumn({
            name: 'type',
            type: 'varchar',
            isNullable: false,
          }),
          new TableColumn({
            name: 'user_id',
            type: 'bigint',
            isNullable: false,
          }),
          new TableColumn({
            name: 'metadata',
            type: 'json',
            isNullable: true,
          }),
          new TableColumn({
            name: 'created_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          }),
          new TableColumn({
            name: 'updated_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
            onUpdate: 'CURRENT_TIMESTAMP',
          }),
          new TableColumn({
            name: 'deleted_at',
            type: 'timestamp',
            isNullable: true,
            default: null,
          }),
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('order_histories');
  }
}
