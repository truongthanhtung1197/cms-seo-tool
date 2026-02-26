import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateOrdersTable1767966423801 implements MigrationInterface {
  private async columnExists(
    queryRunner: QueryRunner,
    table: string,
    column: string,
  ): Promise<boolean> {
    const result = await queryRunner.query(
      `SELECT COUNT(*) as count FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column],
    );
    return result[0].count > 0;
  }

  private async dropColumnIfExists(
    queryRunner: QueryRunner,
    table: string,
    column: string,
  ): Promise<void> {
    if (await this.columnExists(queryRunner, table, column)) {
      await queryRunner.query(`ALTER TABLE ${table} DROP COLUMN ${column}`);
    }
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop unused columns from orders table
    const columnsToDrop = [
      'service_id',
      'service_type',
      'quantity',
      'anchor_text_1',
      'anchor_text_2',
      'url_1',
      'url_2',
      'link_drive',
      'expired_at',
      'new_or_renew',
      'warranty_period',
      'special_order_discount',
    ];

    for (const column of columnsToDrop) {
      await this.dropColumnIfExists(queryRunner, 'orders', column);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Restore dropped columns (with defaults - data is lost)
    const columnsToRestore = [
      'service_id BIGINT DEFAULT NULL',
      "service_type ENUM('GP','TEXTLINK','BANNER','TRAFFIC','ENTITY','BACKLINK','TOOL','CONTENT','CUSTOM') DEFAULT NULL",
      'quantity INT DEFAULT 1',
      'anchor_text_1 VARCHAR(255) DEFAULT NULL',
      'anchor_text_2 VARCHAR(255) DEFAULT NULL',
      'url_1 VARCHAR(255) DEFAULT NULL',
      'url_2 VARCHAR(255) DEFAULT NULL',
      'link_drive VARCHAR(255) DEFAULT NULL',
      'expired_at DATETIME DEFAULT NULL',
      'new_or_renew VARCHAR(255) DEFAULT NULL',
      'warranty_period VARCHAR(255) DEFAULT NULL',
      'special_order_discount DECIMAL(10,2) DEFAULT 0',
    ];

    for (const columnDef of columnsToRestore) {
      const columnName = columnDef.split(' ')[0];
      if (!(await this.columnExists(queryRunner, 'orders', columnName))) {
        await queryRunner.query(`ALTER TABLE orders ADD COLUMN ${columnDef}`);
      }
    }
  }
}
