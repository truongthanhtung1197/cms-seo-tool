import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateDomainsTable1744696401269 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.changeColumn(
      'domains',
      'type',
      new TableColumn({
        name: 'type',
        type: 'varchar',
        length: '100',
        isNullable: true,
        default: null,
      }),
    );

    await queryRunner.addColumns('domains', [
      new TableColumn({
        name: 'assigned_user_id',
        type: 'bigint',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'spent_amount',
        type: 'decimal',
        precision: 12,
        scale: 2,
        isNullable: true,
        default: 0,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {}
}
