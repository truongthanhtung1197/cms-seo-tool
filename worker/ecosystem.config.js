module.exports = {
  apps: [{
    name: 'seo-worker',
    script: 'dist/main.js',
    instances: 1,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      REDIS_HOST: '10.0.0.1',
      REDIS_PORT: '6379',
      REDIS_PASSWORD: '',
      WORKER_ID: 'worker-vps-a',
      WORKER_CONCURRENCY: '3',
    },
  }],
};
