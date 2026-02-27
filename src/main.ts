import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Queue as BullMQQueue } from 'bullmq';

import { urlencoded } from 'express';
import ms from 'ms';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Set global prefix BEFORE Swagger setup
  app.setGlobalPrefix('api/v1');

  const config = new DocumentBuilder()
    .setTitle('CRM SALES SERVER 1')
    .setDescription('Tài liệu API cho hệ thống quản lý dịch vụ & đơn hàng CRM')
    .setVersion('2.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        in: 'header',
      },
      'jwt',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    ignoreGlobalPrefix: false,
    deepScanRoutes: true,
  });

  // Middleware để disable cache cho Swagger endpoints
  app.use('/api/v1/docs', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  SwaggerModule.setup('api/v1/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: false,
      tryItOutEnabled: true,
      defaultModelsExpandDepth: 1,
      docExpansion: 'list',
      version: '2.0',
      url: `/api/v1/docs-json?v=${Date.now()}`,
    },
  });

  app.use(urlencoded({ extended: true, limit: '10mb' }));
  app.enableCors({
    origin: [
      'https://codecubed.io',
      'http://localhost:3000',
      'http://localhost:3001',
    ],
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useStaticAssets(join(__dirname, '..', 'public/images'), {
    prefix: '/images',
  });
  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT') ?? 4002;
  app.getHttpServer().setTimeout(ms('2.5 hrs'));

  // Bull Board integration (BullMQ)
  const importQueue = app.get<BullMQQueue>('BullQueue_import-queue');
  const seoQueue = app.get<BullMQQueue>('SEO_QUEUE');
  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath('/api/v1/admin/queues');

  createBullBoard({
    queues: [
      new BullMQAdapter(importQueue),
      new BullMQAdapter(seoQueue),
    ],
    serverAdapter,
  });
  app.use('/api/v1/admin/queues', serverAdapter.getRouter());

  await app.listen(port, '0.0.0.0');

  console.log(`Server is running on port http://localhost:${port}`);
  console.log(`Swagger is running on http://localhost:${port}/api/v1/docs`);
  console.log(
    `Bull Board is running on http://localhost:${port}/api/v1/admin/queues`,
  );
}
bootstrap();
