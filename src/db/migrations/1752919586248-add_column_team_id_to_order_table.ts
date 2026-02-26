import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddColumnTeamIdToOrderTable1752919586248
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'orders',
      new TableColumn({
        name: 'team_id',
        type: 'int',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('orders', 'team_id');
  }
}
