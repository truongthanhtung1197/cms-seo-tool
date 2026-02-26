import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddUpdateStatusAtToOrderTable1754374883367
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'orders',
      new TableColumn({
        name: 'update_status_at',
        type: 'timestamp',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE orders DROP COLUMN update_status_at`);
  }
}
