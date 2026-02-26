import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateServicesTable1747301942950 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns('services', [
      new TableColumn({
        name: 'ref_domain',
        type: 'decimal',
        precision: 12,
        scale: 2,
        isNullable: true,
        default: 0,
      }),
      new TableColumn({
        name: 'dr',
        type: 'decimal',
        precision: 12,
        scale: 2,
        isNullable: true,
        default: 0,
      }),
      new TableColumn({
        name: 'organic_traffic',
        type: 'decimal',
        precision: 12,
        scale: 2,
        isNullable: true,
        default: 0,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('services', 'ref_domain');
    await queryRunner.dropColumn('services', 'dr');
    await queryRunner.dropColumn('services', 'organic_traffic');
  }
}
