import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateServicesTable1744695831570 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.changeColumn(
      'services',
      'type',
      new TableColumn({
        name: 'type',
        type: 'varchar',
        length: '100',
        isNullable: true,
        default: null,
      }),
    );

    await queryRunner.addColumns('services', [
      new TableColumn({
        name: 'type_pack',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'field_type',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'url_demo',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'is_index',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'is_show',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'is_sale_text_link',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'text_link_price',
        type: 'decimal',
        precision: 12,
        scale: 2,
        isNullable: true,
        default: 0,
      }),
      new TableColumn({
        name: 'text_link_duration',
        type: 'int',
        default: 0,
      }),
      new TableColumn({
        name: 'text_link_note',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'is_follow_text_link',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'is_home_text_link',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'is_footer_text_link',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'is_sale_guest_post',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'guest_post_price',
        type: 'decimal',
        precision: 12,
        scale: 2,
        isNullable: true,
        default: 0,
      }),
      new TableColumn({
        name: 'guest_post_note',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'is_follow_guest_post',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'is_index_guest_post',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'is_sale_banner',
        type: 'boolean',
        default: false,
      }),
      new TableColumn({
        name: 'banner_price',
        type: 'decimal',
        precision: 12,
        scale: 2,
        isNullable: true,
        default: 0,
      }),
      new TableColumn({
        name: 'banner_duration',
        type: 'int',
        default: 0,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('services', 'type_pack');
    await queryRunner.dropColumn('services', 'field_type');
    await queryRunner.dropColumn('services', 'url_demo');
    await queryRunner.dropColumn('services', 'is_index');
    await queryRunner.dropColumn('services', 'is_show');
    await queryRunner.dropColumn('services', 'is_sale_text_link');
    await queryRunner.dropColumn('services', 'text_link_price');
    await queryRunner.dropColumn('services', 'text_link_duration');
    await queryRunner.dropColumn('services', 'text_link_note');
    await queryRunner.dropColumn('services', 'is_follow_text_link');
    await queryRunner.dropColumn('services', 'is_home_text_link');
    await queryRunner.dropColumn('services', 'is_footer_text_link');
    await queryRunner.dropColumn('services', 'is_sale_guest_post');
    await queryRunner.dropColumn('services', 'guest_post_price');
    await queryRunner.dropColumn('services', 'guest_post_note');
    await queryRunner.dropColumn('services', 'is_follow_guest_post');
    await queryRunner.dropColumn('services', 'is_index_guest_post');
    await queryRunner.dropColumn('services', 'is_sale_banner');
    await queryRunner.dropColumn('services', 'banner_price');
    await queryRunner.dropColumn('services', 'banner_duration');
  }
}
