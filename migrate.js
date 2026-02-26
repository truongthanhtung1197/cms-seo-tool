#!/usr/bin/env node
/**
 * Migration script for production
 * Chạy migration từ dist sau khi build
 *
 * ⚠️ LƯU Ý: Migration có thể chứa operations nguy hiểm (DROP COLUMN, DROP TABLE, DELETE)
 * - TypeORM chỉ chạy migrations CHƯA chạy (tracked trong migrations table)
 * - Các migration đã chạy sẽ KHÔNG chạy lại
 * - Nên backup database trước khi chạy migration mới
 */
require('dotenv').config();
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// Kiểm tra dist folder tồn tại
const distPath = path.join(__dirname, 'dist');
if (!fs.existsSync(distPath)) {
  console.error(
    '❌ Error: dist folder not found. Please run "yarn build" first.',
  );
  process.exit(1);
}

// Kiểm tra data-source.js tồn tại
const dataSourcePath = path.join(distPath, 'db', 'data-source.js');
if (!fs.existsSync(dataSourcePath)) {
  console.error(
    '❌ Error: dist/db/data-source.js not found. Please run "yarn build" first.',
  );
  process.exit(1);
}

// ⚠️ CẢNH BÁO về migration nguy hiểm
console.log('⚠️  WARNING: Migrations may contain dangerous operations:');
console.log('   - DROP COLUMN (will lose data in that column)');
console.log('   - DROP TABLE (will lose all data in that table)');
console.log('   - DELETE FROM (will permanently delete rows)');
console.log('');
console.log('💡 Recommendation: Backup database before running migrations');
console.log('   Example: mysqldump -u user -p database > backup.sql');
console.log('');

try {
  console.log('🔄 Running migrations from dist...');
  console.log(`📁 Data source: ${dataSourcePath}`);
  console.log(`📂 Working directory: ${__dirname}`);
  console.log('');

  // Chạy migration với đầy đủ environment variables
  // TypeORM sẽ chỉ chạy các migration CHƯA chạy (tracked trong migrations table)
  execSync(
    `node ./node_modules/typeorm/cli.js migration:run -d ./dist/db/data-source.js`,
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: process.env.NODE_ENV || 'production',
      },
      cwd: __dirname,
      encoding: 'utf8',
    },
  );

  console.log('');
  console.log('✅ Migrations completed successfully');
  console.log(
    '💡 Note: Only NEW migrations were executed (already run migrations are skipped)',
  );
  process.exit(0);
} catch (error) {
  // execSync sẽ throw error nếu command fail
  const exitCode = error.status || error.code || 1;
  console.error('');
  console.error(`❌ Migration failed with exit code: ${exitCode}`);

  // Nếu migration đã chạy rồi (no pending migrations), không fail deployment
  if (exitCode === 0 || error.message?.includes('already executed')) {
    console.log('ℹ️  No new migrations to run');
    process.exit(0);
  }

  // Các lỗi khác sẽ fail deployment
  console.error('💡 If data was lost, restore from backup immediately!');
  process.exit(exitCode);
}
