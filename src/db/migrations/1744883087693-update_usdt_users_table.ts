import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateUsdtUsersTable1744883087693 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.changeColumn(
      'users',
      'ustd',
      new TableColumn({
        name: 'usdt',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {}
}
