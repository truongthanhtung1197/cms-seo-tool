import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class ChangeTelegramThreadIdIntUsers1766494889201
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Xoá cột telegram_chat_id cũ
    await queryRunner.dropColumn('users', 'telegram_chat_id');

    // Thêm cột telegram_thread_id kiểu varchar
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'telegram_thread_id',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Rollback: xoá telegram_thread_id và thêm lại telegram_chat_id
    await queryRunner.dropColumn('users', 'telegram_thread_id');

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
}
