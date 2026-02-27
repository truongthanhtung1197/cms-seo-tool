import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateSharedWorkersTable1772168093178
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasTable = await queryRunner.hasTable('workers');
    if (hasTable) return;

    await queryRunner.createTable(
      new Table({
        name: 'workers',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'name', type: 'varchar', length: '255' },
          { name: 'vps_ip', type: 'varchar', length: '45' },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'offline'",
          },
          { name: 'max_threads', type: 'int', default: 3 },
          { name: 'current_threads', type: 'int', default: 0 },
          {
            name: 'last_heartbeat',
            type: 'datetime',
            isNullable: true,
            default: null,
          },
          {
            name: 'created_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updated_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
            onUpdate: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'deleted_at',
            type: 'datetime',
            isNullable: true,
            default: null,
          },
        ],
        indices: [
          { name: 'IDX_workers_status', columnNames: ['status'] },
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('workers', true);
  }
}
