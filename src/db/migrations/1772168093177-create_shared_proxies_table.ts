import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateSharedProxiesTable1772168093177
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasTable = await queryRunner.hasTable('proxies');
    if (hasTable) return;

    await queryRunner.createTable(
      new Table({
        name: 'proxies',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'host', type: 'varchar', length: '255' },
          { name: 'port', type: 'int' },
          {
            name: 'username',
            type: 'varchar',
            length: '255',
            isNullable: true,
            default: null,
          },
          {
            name: 'password',
            type: 'varchar',
            length: '255',
            isNullable: true,
            default: null,
          },
          {
            name: 'protocol',
            type: 'varchar',
            length: '10',
            default: "'http'",
          },
          {
            name: 'country',
            type: 'varchar',
            length: '10',
            isNullable: true,
            default: null,
          },
          {
            name: 'type',
            type: 'varchar',
            length: '20',
            default: "'datacenter'",
          },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'active'",
          },
          { name: 'fail_count', type: 'int', default: 0 },
          {
            name: 'last_used_at',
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
          { name: 'IDX_proxies_status', columnNames: ['status'] },
          { name: 'IDX_proxies_country', columnNames: ['country'] },
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('proxies', true);
  }
}
