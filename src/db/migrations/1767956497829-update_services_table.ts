import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateServicesTable1767956497829 implements MigrationInterface {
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
    // 1. Drop unused columns from services table
    const columnsToDrop = [
      'type',
      'type_pack',
      'field_type',
      'url_demo',
      'is_index',
      'is_show',
      'is_sale_text_link',
      'text_link_price',
      'text_link_duration',
      'text_link_note',
      'is_follow_text_link',
      'is_home_text_link',
      'is_footer_text_link',
      'is_sale_guest_post',
      'guest_post_price',
      'guest_post_note',
      'note',
      'is_follow_guest_post',
      'is_index_guest_post',
      'is_sale_banner',
      'banner_price',
      'banner_duration',
      'ref_domain',
      'dr',
      'organic_traffic',
      'discount_pack_service',
      'discount_text_link_service',
      'discount_guest_post_service',
      'discount_banner_service',
    ];

    for (const column of columnsToDrop) {
      await this.dropColumnIfExists(queryRunner, 'services', column);
    }

    // 2. Add discount column if not exists
    if (!(await this.columnExists(queryRunner, 'services', 'discount'))) {
      await queryRunner.query(
        `ALTER TABLE services ADD COLUMN discount DECIMAL(12,2) DEFAULT 0`,
      );
    }

    // 3. Drop service_type from order_details and cart_details
    await this.dropColumnIfExists(queryRunner, 'order_details', 'service_type');
    await this.dropColumnIfExists(queryRunner, 'cart_details', 'service_type');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // 1. Restore service_type columns
    if (
      !(await this.columnExists(queryRunner, 'order_details', 'service_type'))
    ) {
      await queryRunner.query(`
        ALTER TABLE order_details
          ADD COLUMN service_type ENUM('GP','TEXTLINK','BANNER','TRAFFIC','ENTITY','BACKLINK','TOOL','CONTENT','CUSTOM') DEFAULT 'GP'
      `);
    }
    if (
      !(await this.columnExists(queryRunner, 'cart_details', 'service_type'))
    ) {
      await queryRunner.query(`
        ALTER TABLE cart_details
          ADD COLUMN service_type ENUM('GP','TEXTLINK','BANNER','TRAFFIC','ENTITY','BACKLINK','TOOL','CONTENT','CUSTOM') DEFAULT 'GP'
      `);
    }

    // 2. Drop discount column
    await this.dropColumnIfExists(queryRunner, 'services', 'discount');

    // 3. Restore dropped columns (with defaults - data is lost)
    const columnsToRestore = [
      "type ENUM('GP','TEXTLINK','BANNER','TRAFFIC','ENTITY','BACKLINK','TOOL','CONTENT','CUSTOM') DEFAULT NULL",
      "type_pack ENUM('DOMAIN','PACK','CONTENT','CUSTOM') DEFAULT 'DOMAIN'",
      "field_type ENUM('TECHNICAL','SPORT','BUSINESS','GENERAL') DEFAULT 'GENERAL'",
      'url_demo VARCHAR(255) DEFAULT NULL',
      'is_index TINYINT(1) DEFAULT 0',
      'is_show TINYINT(1) DEFAULT 0',
      'is_sale_text_link TINYINT(1) DEFAULT 0',
      'text_link_price INT DEFAULT NULL',
      'text_link_duration INT DEFAULT NULL',
      'text_link_note VARCHAR(255) DEFAULT NULL',
      'is_follow_text_link TINYINT(1) DEFAULT 0',
      'is_home_text_link TINYINT(1) DEFAULT 0',
      'is_footer_text_link TINYINT(1) DEFAULT 0',
      'is_sale_guest_post TINYINT(1) DEFAULT 0',
      'guest_post_price DECIMAL(12,2) DEFAULT NULL',
      'guest_post_note VARCHAR(255) DEFAULT NULL',
      'note VARCHAR(500) DEFAULT NULL',
      'is_follow_guest_post TINYINT(1) DEFAULT 0',
      'is_index_guest_post TINYINT(1) DEFAULT 0',
      'is_sale_banner TINYINT(1) DEFAULT 0',
      'banner_price DECIMAL(12,2) DEFAULT NULL',
      'banner_duration INT DEFAULT NULL',
      'ref_domain INT DEFAULT 0',
      'dr INT DEFAULT 0',
      'organic_traffic INT DEFAULT 0',
      'discount_pack_service INT DEFAULT 0',
      'discount_text_link_service INT DEFAULT 0',
      'discount_guest_post_service INT DEFAULT 0',
      'discount_banner_service INT DEFAULT 0',
    ];

    for (const columnDef of columnsToRestore) {
      const columnName = columnDef.split(' ')[0];
      if (!(await this.columnExists(queryRunner, 'services', columnName))) {
        await queryRunner.query(
          `ALTER TABLE services ADD COLUMN ${columnDef}`,
        );
      }
    }
  }
}
