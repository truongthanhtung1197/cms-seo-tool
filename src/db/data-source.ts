import { ConfigService } from '@nestjs/config';
import { config } from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';
import { SeederOptions } from 'typeorm-extension';

config();

export const dataSourceOptions = (): DataSourceOptions & SeederOptions => {
  const config = new ConfigService();
  return {
    type: 'mysql',
    host: config.get('DB_HOST'),
    port: config.get('DB_PORT'),
    username: config.get('DB_USERNAME'),
    password: config.get('DB_PASSWORD'),
    database: config.get('DB_NAME'),
    entities: ['dist/**/*.entity{.ts,.js}'],
    migrations: ['dist/db/migrations/*{.ts,.js}'],
    seeds: ['dist/db/seeds/**/*{.ts,.js}'],
    synchronize: false,
    seedTracking: false,
    // MySQL đang là UTC, Set utc cho server để lưu đúng timezone
    timezone: 'Z', // UTC - để tránh confusion, lưu tất cả theo UTC, để lúc query ORM không tự động convert sai timezone
  };
};

export default new DataSource(dataSourceOptions());
