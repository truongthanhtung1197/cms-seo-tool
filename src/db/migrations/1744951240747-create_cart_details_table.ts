import { MigrationInterface, QueryRunner, Table, TableColumn } from 'typeorm';

export class CreateCartDetailsTable1744951240747 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'cart_details',
        columns: [
          new TableColumn({
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          }),
          new TableColumn({
            name: 'cart_id',
            type: 'int',
            isNullable: false,
          }),
          new TableColumn({
            name: 'service_id',
            type: 'int',
            isNullable: false,
          }),
          new TableColumn({
            name: 'quantity',
            type: 'int',
            default: 1,
            isNullable: false,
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
    await queryRunner.dropTable('cart_details');
  }
}
