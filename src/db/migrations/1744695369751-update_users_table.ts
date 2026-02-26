import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateUsersTable1744695369751 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns('users', [
      new TableColumn({
        name: 'telegram_username',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'phone',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'bank_name',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'bank_number',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'bank_name_in_card',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'ustd',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('users', 'telegram_username');
    await queryRunner.dropColumn('users', 'phone');
    await queryRunner.dropColumn('users', 'bank_name');
    await queryRunner.dropColumn('users', 'bank_number');
    await queryRunner.dropColumn('users', 'bank_name_in_card');
    await queryRunner.dropColumn('users', 'ustd');
  }
}
