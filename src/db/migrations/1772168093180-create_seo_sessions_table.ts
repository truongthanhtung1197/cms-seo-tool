import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateSeoSessionsTable1772168093180
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasTable = await queryRunner.hasTable('seo_sessions');
    if (hasTable) return;

    await queryRunner.createTable(
      new Table({
        name: 'seo_sessions',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'campaign_id', type: 'bigint' },
          {
            name: 'worker_id',
            type: 'bigint',
            isNullable: true,
            default: null,
          },
          {
            name: 'proxy_id',
            type: 'bigint',
            isNullable: true,
            default: null,
          },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'QUEUED'",
          },
          {
            name: 'start_time',
            type: 'datetime',
            isNullable: true,
            default: null,
          },
          {
            name: 'end_time',
            type: 'datetime',
            isNullable: true,
            default: null,
          },
          {
            name: 'total_duration',
            type: 'int',
            isNullable: true,
            default: null,
          },
          {
            name: 'device_ua',
            type: 'varchar',
            length: '500',
            isNullable: true,
            default: null,
          },
          {
            name: 'browser_version',
            type: 'varchar',
            length: '50',
            isNullable: true,
            default: null,
          },
          {
            name: 'ip_used',
            type: 'varchar',
            length: '45',
            isNullable: true,
            default: null,
          },
          {
            name: 'google_page_found',
            type: 'int',
            isNullable: true,
            default: null,
          },
          {
            name: 'google_position_found',
            type: 'int',
            isNullable: true,
            default: null,
          },
          { name: 'fallback_to_direct', type: 'tinyint', default: 0 },
          {
            name: 'referrer_used',
            type: 'varchar',
            length: '255',
            isNullable: true,
            default: null,
          },
          { name: 'pages_visited', type: 'int', default: 0 },
          {
            name: 'error_message',
            type: 'text',
            isNullable: true,
            default: null,
          },
          {
            name: 'cost',
            type: 'decimal',
            precision: 18,
            scale: 2,
            default: 0,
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
          {
            name: 'IDX_seo_sessions_campaign_id',
            columnNames: ['campaign_id'],
          },
          {
            name: 'IDX_seo_sessions_worker_id',
            columnNames: ['worker_id'],
          },
          {
            name: 'IDX_seo_sessions_status',
            columnNames: ['status'],
          },
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('seo_sessions', true);
  }
}
