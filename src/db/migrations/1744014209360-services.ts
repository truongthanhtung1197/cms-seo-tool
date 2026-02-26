import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class Services1744014209360 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'services',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'name', type: 'varchar' },
          {
            name: 'type',
            type: 'enum',
            enum: ['GP', 'TEXTLINK', 'ENTITY', 'BACKLINK'],
            default: `'GP'`,
          },
          { name: 'price', type: 'decimal', precision: 12, scale: 2 },
          { name: 'description', type: 'text', isNullable: true },
          { name: 'user_id', type: 'bigint' },
          { name: 'domain_id', type: 'bigint' },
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
        foreignKeys: [
          {
            columnNames: ['domain_id'],
            referencedTableName: 'domains',
            referencedColumnNames: ['id'],
          },
          {
            columnNames: ['user_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
          },
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('services');
  }
}
