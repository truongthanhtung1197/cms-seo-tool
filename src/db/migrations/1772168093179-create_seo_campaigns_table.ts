import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateSeoCampaignsTable1772168093179
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasTable = await queryRunner.hasTable('seo_campaigns');
    if (hasTable) return;

    await queryRunner.createTable(
      new Table({
        name: 'seo_campaigns',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'user_id', type: 'bigint' },
          { name: 'tool_id', type: 'bigint' },
          {
            name: 'keyword',
            type: 'varchar',
            length: '500',
            isNullable: true,
            default: null,
          },
          { name: 'domain', type: 'varchar', length: '500' },
          { name: 'traffic_type', type: 'varchar', length: '20' },
          {
            name: 'referrer_source',
            type: 'varchar',
            length: '100',
            isNullable: true,
            default: null,
          },
          { name: 'total_sessions', type: 'int' },
          { name: 'internal_clicks', type: 'int', default: 0 },
          { name: 'time_on_landing', type: 'int', default: 10 },
          { name: 'time_on_subpage', type: 'int', default: 10 },
          {
            name: 'device_type',
            type: 'varchar',
            length: '10',
            default: "'DESKTOP'",
          },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'PENDING'",
          },
          {
            name: 'total_cost',
            type: 'decimal',
            precision: 18,
            scale: 2,
            default: 0,
          },
          { name: 'completed_sessions', type: 'int', default: 0 },
          { name: 'failed_sessions', type: 'int', default: 0 },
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
            name: 'IDX_seo_campaigns_user_id',
            columnNames: ['user_id'],
          },
          {
            name: 'IDX_seo_campaigns_tool_id',
            columnNames: ['tool_id'],
          },
          {
            name: 'IDX_seo_campaigns_status',
            columnNames: ['status'],
          },
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('seo_campaigns', true);
  }
}
