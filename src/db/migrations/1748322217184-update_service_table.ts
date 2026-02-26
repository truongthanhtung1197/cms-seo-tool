import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateServiceTable1748322217184 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('services', 'discount');
    await queryRunner.addColumns('services', [
      new TableColumn({
        name: 'discount_pack_service',
        type: 'decimal',
        precision: 10,
        scale: 2,
        default: 0,
      }),
      new TableColumn({
        name: 'discount_text_link_service',
        type: 'decimal',
        precision: 10,
        scale: 2,
        default: 0,
      }),
      new TableColumn({
        name: 'discount_guest_post_service',
        type: 'decimal',
        precision: 10,
        scale: 2,
        default: 0,
      }),
      new TableColumn({
        name: 'discount_banner_service',
        type: 'decimal',
        precision: 10,
        scale: 2,
        default: 0,
      }),
    ]);
  }
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumns('services', [
      'discount_pack_service',
      'discount_text_link_service',
      'discount_guest_post_service',
      'discount_banner_service',
    ]);
    await queryRunner.addColumn(
      'services',
      new TableColumn({
        name: 'discount',
        type: 'decimal',
        precision: 10,
        scale: 2,
      }),
    );
  }
}
