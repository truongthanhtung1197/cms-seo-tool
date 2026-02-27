import { Queue, QueueEvents } from 'bullmq';
import { SEO_QUEUE_NAME } from 'src/shared/interfaces/seo-job.interface';

export const SEO_QUEUE_TOKEN = 'SEO_QUEUE';
export const SEO_QUEUE_EVENTS_TOKEN = 'SEO_QUEUE_EVENTS';

export const seoQueueProviders = [
  {
    provide: SEO_QUEUE_TOKEN,
    useFactory: () => {
      return new Queue(SEO_QUEUE_NAME, {
        connection: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          password: process.env.REDIS_PASSWORD || undefined,
        },
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'fixed', delay: 5000 },
          removeOnComplete: 100,
          removeOnFail: 200,
        },
      });
    },
  },
  {
    provide: SEO_QUEUE_EVENTS_TOKEN,
    useFactory: () => {
      return new QueueEvents(SEO_QUEUE_NAME, {
        connection: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          password: process.env.REDIS_PASSWORD || undefined,
        },
      });
    },
  },
];
