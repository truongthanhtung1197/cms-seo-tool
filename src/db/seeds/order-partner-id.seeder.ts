import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';

/**
 * Seeder để populate partner_id cho các orders cũ
 *
 * Logic:
 * - Lấy partner_id từ order_details đầu tiên của mỗi order
 * - JOIN với services để lấy userId (đây chính là partner_id)
 * - UPDATE orders SET partner_id = service.user_id
 */
export default class OrderPartnerIdSeeder implements Seeder {
  /**
   * Track seeder execution.
   *
   * Default: false
   */
  track = false;

  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      console.log('🔄 Starting to populate partner_id for existing orders...');

      // Kiểm tra column partner_id đã tồn tại chưa
      const hasColumn = await queryRunner.hasColumn('orders', 'partner_id');
      if (!hasColumn) {
        console.error(
          '❌ Column partner_id does not exist. Please run migration first.',
        );
        throw new Error('Column partner_id does not exist');
      }

      // Đếm số orders cần update
      const totalOrders = await queryRunner.query(
        `SELECT COUNT(*) as count FROM orders WHERE partner_id IS NULL`,
      );
      const count = totalOrders[0]?.count || 0;
      console.log(`📊 Found ${count} orders without partner_id`);

      if (count === 0) {
        console.log('✅ All orders already have partner_id');
        await queryRunner.commitTransaction();
        return;
      }

      // Update partner_id cho các orders dựa trên order_details đầu tiên
      // Logic: Lấy userId từ service của order_detail đầu tiên
      // Sử dụng MAX() để tránh lỗi GROUP BY với sql_mode=only_full_group_by
      // (Vì mỗi order thường có cùng partner_id từ tất cả order_details)
      const updateQuery = `
        UPDATE orders o
        INNER JOIN (
          SELECT 
            od.order_id,
            MAX(s.user_id) as partner_id
          FROM order_details od
          INNER JOIN services s ON od.service_id = s.id
          WHERE od.deleted_at IS NULL
            AND s.deleted_at IS NULL
          GROUP BY od.order_id
        ) AS partner_data ON o.id = partner_data.order_id
        SET o.partner_id = partner_data.partner_id
        WHERE o.partner_id IS NULL
          AND o.deleted_at IS NULL
      `;

      const result = await queryRunner.query(updateQuery);
      const affectedRows = result.affectedRows || 0;

      console.log(`✅ Updated ${affectedRows} orders with partner_id`);

      // Kiểm tra xem còn orders nào chưa có partner_id không
      const remainingOrders = await queryRunner.query(
        `SELECT COUNT(*) as count FROM orders WHERE partner_id IS NULL AND deleted_at IS NULL`,
      );
      const remaining = remainingOrders[0]?.count || 0;

      if (remaining > 0) {
        console.log(
          `⚠️  Warning: ${remaining} orders still don't have partner_id (may not have order_details or services)`,
        );
      }

      await queryRunner.commitTransaction();
      console.log('✅ Successfully populated partner_id for existing orders');
    } catch (error) {
      await queryRunner.rollbackTransaction();
      console.error('❌ Error populating partner_id:', error);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
