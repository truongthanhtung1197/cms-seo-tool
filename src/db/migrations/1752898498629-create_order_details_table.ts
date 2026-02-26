import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateOrderDetailsTable1752898498629
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'order_details',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'order_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'service_id',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'quantity',
            type: 'int',
            isNullable: false,
            default: 1,
          },
          {
            name: 'service_type',
            type: 'varchar',
            isNullable: false,
          },
          {
            name: 'anchor_text_1',
            type: 'varchar',
            isNullable: true,
          },
          {
            name: 'anchor_text_2',
            type: 'varchar',
            isNullable: true,
          },
          {
            name: 'url_1',
            type: 'varchar',
            isNullable: true,
          },
          {
            name: 'url_2',
            type: 'varchar',
            isNullable: true,
          },
          {
            name: 'link_drive',
            type: 'varchar',
            isNullable: true,
          },
          {
            name: 'expired_at',
            type: 'datetime',
            isNullable: true,
          },
          {
            name: 'new_or_renew',
            type: 'varchar',
            isNullable: true,
          },
          {
            name: 'warranty_period',
            type: 'varchar',
            isNullable: true,
          },
          {
            name: 'price',
            type: 'decimal',
            precision: 10,
            scale: 2,
            default: 0,
          },
          {
            name: 'discount',
            type: 'decimal',
            precision: 10,
            scale: 2,
            default: 0,
          },
          {
            name: 'service_metadata',
            type: 'json',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updated_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
            onUpdate: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'deleted_at',
            type: 'datetime',
            isNullable: true,
            default: null,
          },
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('order_details');
  }
}
