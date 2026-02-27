import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateSharedToolsAndPricingTables1772168093176
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create tools table
    const hasTools = await queryRunner.hasTable('tools');
    if (!hasTools) {
      await queryRunner.createTable(
        new Table({
          name: 'tools',
          columns: [
            {
              name: 'id',
              type: 'bigint',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'increment',
            },
            {
              name: 'slug',
              type: 'varchar',
              length: '100',
              isUnique: true,
            },
            { name: 'name', type: 'varchar', length: '255' },
            {
              name: 'description',
              type: 'text',
              isNullable: true,
              default: null,
            },
            { name: 'is_active', type: 'tinyint', default: 1 },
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
              name: 'IDX_tools_slug',
              columnNames: ['slug'],
              isUnique: true,
            },
          ],
        }),
      );
    }

    // Create tool_pricing table
    const hasToolPricing = await queryRunner.hasTable('tool_pricing');
    if (!hasToolPricing) {
      await queryRunner.createTable(
        new Table({
          name: 'tool_pricing',
          columns: [
            {
              name: 'id',
              type: 'bigint',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'increment',
            },
            { name: 'tool_id', type: 'bigint' },
            { name: 'variant', type: 'varchar', length: '50' },
            {
              name: 'base_price',
              type: 'decimal',
              precision: 18,
              scale: 2,
              default: 0,
            },
            {
              name: 'unit_price',
              type: 'decimal',
              precision: 18,
              scale: 2,
              default: 0,
            },
            { name: 'is_active', type: 'tinyint', default: 1 },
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
              name: 'IDX_tool_pricing_tool_id',
              columnNames: ['tool_id'],
            },
            {
              name: 'IDX_tool_pricing_tool_id_variant',
              columnNames: ['tool_id', 'variant'],
              isUnique: true,
            },
          ],
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('tool_pricing', true);
    await queryRunner.dropTable('tools', true);
  }
}
