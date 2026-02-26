import { MigrationInterface, QueryRunner, Table, TableColumn } from 'typeorm';

export class CreateNotificationsTable1755000000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'notifications',
        columns: [
          new TableColumn({
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          }),
          new TableColumn({
            name: 'sender_id',
            type: 'bigint',
            isNullable: true,
            default: null,
          }),
          new TableColumn({
            name: 'receiver_id',
            type: 'bigint',
            isNullable: false,
          }),
          new TableColumn({
            name: 'message',
            type: 'text',
            isNullable: false,
          }),
          new TableColumn({
            name: 'type',
            type: 'varchar',
            length: '255',
            isNullable: true,
          }),
          new TableColumn({
            name: 'read_at',
            type: 'datetime',
            isNullable: true,
            default: null,
          }),
          new TableColumn({
            name: 'metadata',
            type: 'json',
            isNullable: true,
            default: null,
          }),
          new TableColumn({
            name: 'created_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          }),
          new TableColumn({
            name: 'updated_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
            onUpdate: 'CURRENT_TIMESTAMP',
          }),
          new TableColumn({
            name: 'deleted_at',
            type: 'datetime',
            isNullable: true,
            default: null,
          }),
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('notifications');
  }
}
