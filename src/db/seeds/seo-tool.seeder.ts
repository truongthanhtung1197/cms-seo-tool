import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { DataSource } from 'typeorm';

export default class SeoToolSeeder implements Seeder {
  track = false;

  public async run(dataSource: DataSource): Promise<void> {
    // Upsert seo-traffic tool
    await dataSource.query(
      `INSERT INTO tools (slug, name, description, is_active)
       VALUES ('seo-traffic', 'SEO Traffic Simulation', 'Simulate organic traffic via Google Search, Direct, or Social Referral', 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)`,
    );

    // Get tool id
    const [tool] = await dataSource.query(
      `SELECT id FROM tools WHERE slug = 'seo-traffic' LIMIT 1`,
    );
    const toolId = tool.id;

    // Upsert 3 pricing variants
    const variants = [
      { variant: 'DIRECT', basePrice: 300, unitPrice: 50 },
      { variant: 'SOCIAL_REFER', basePrice: 400, unitPrice: 80 },
      { variant: 'GOOGLE_SEARCH', basePrice: 500, unitPrice: 100 },
    ];

    for (const v of variants) {
      await dataSource.query(
        `INSERT INTO tool_pricing (tool_id, variant, base_price, unit_price, is_active)
         VALUES (?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE base_price = VALUES(base_price), unit_price = VALUES(unit_price)`,
        [toolId, v.variant, v.basePrice, v.unitPrice],
      );
    }
  }
}
