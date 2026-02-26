import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateOrdersTable1747316995368 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns('orders', [
      new TableColumn({
        name: 'anchor_text_1',
        type: 'varchar',
        isNullable: true,
      }),
      new TableColumn({
        name: 'anchor_text_2',
        type: 'varchar',
        isNullable: true,
      }),
      new TableColumn({
        name: 'url_1',
        type: 'varchar',
        isNullable: true,
      }),
      new TableColumn({
        name: 'url_2',
        type: 'varchar',
        isNullable: true,
      }),
      new TableColumn({
        name: 'link_drive',
        type: 'varchar',
        isNullable: true,
      }),
      new TableColumn({
        name: 'order_at',
        type: 'datetime',
        isNullable: true,
      }),
      new TableColumn({
        name: 'expired_at',
        type: 'datetime',
        isNullable: true,
      }),
      new TableColumn({
        name: 'new_or_renew',
        type: 'varchar',
        isNullable: true,
      }),
      new TableColumn({
        name: 'warranty_period',
        type: 'varchar',
        isNullable: true,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('orders', 'anchor_text_1');
    await queryRunner.dropColumn('orders', 'anchor_text_2');
    await queryRunner.dropColumn('orders', 'url_1');
    await queryRunner.dropColumn('orders', 'url_2');
    await queryRunner.dropColumn('orders', 'link_drive');
    await queryRunner.dropColumn('orders', 'order_at');
    await queryRunner.dropColumn('orders', 'expired_at');
    await queryRunner.dropColumn('orders', 'new_or_renew');
    await queryRunner.dropColumn('orders', 'warranty_period');
  }
}
