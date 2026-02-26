import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddPartnerIdToOrders1766300473812 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Thêm column partner_id vào bảng orders
    await queryRunner.addColumn(
      'orders',
      new TableColumn({
        name: 'partner_id',
        type: 'bigint',
        isNullable: true,
        default: null,
      }),
    );

    console.log('✅ Added partner_id column to orders table');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Xóa column partner_id
    await queryRunner.dropColumn('orders', 'partner_id');

    console.log('✅ Removed partner_id column from orders table');
  }
}
