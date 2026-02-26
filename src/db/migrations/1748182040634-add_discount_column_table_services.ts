import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddDiscountColumnTableServices1748182040634
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'services',
      new TableColumn({
        name: 'discount',
        type: 'decimal',
        precision: 10,
        scale: 2,
        default: 0,
      }),
    );
    await queryRunner.addColumns('orders', [
      new TableColumn({
        name: 'discount',
        type: 'decimal',
        precision: 10,
        scale: 2,
        default: 0,
      }),
      new TableColumn({
        name: 'price',
        type: 'decimal',
        precision: 10,
        scale: 2,
        default: 0,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('services', 'discount');
    await queryRunner.dropColumn('orders', 'discount');
    await queryRunner.dropColumn('orders', 'price');
  }
}
