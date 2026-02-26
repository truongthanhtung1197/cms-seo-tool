import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddTelegramIdToUsers1766412124229 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'telegram_id',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
    );

    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'telegram_chat_id',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('users', 'telegram_chat_id');
    await queryRunner.dropColumn('users', 'telegram_id');
  }
}
