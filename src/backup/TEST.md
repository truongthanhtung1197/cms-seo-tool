# Hướng dẫn Test Backup

## Cách 1: Test qua API Endpoint (Khuyến nghị)

### Option A: Endpoint Public (Test nhanh)

```bash
# Test backup ngay lập tức (không cần auth)
curl -X POST http://localhost:4002/api/v1/backup/test

# Hoặc với secret key (nếu đã set BACKUP_TEST_KEY trong .env)
curl -X POST "http://localhost:4002/api/v1/backup/test?key=your_secret_key"
```

### Option B: Endpoint Protected (Production)

1. **Login để lấy JWT token:**
```bash
curl -X POST http://localhost:4002/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "your_username",
    "password": "your_password"
  }'
```

2. **Trigger backup với JWT token:**
```bash
curl -X POST http://localhost:4002/api/v1/backup/trigger \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Cách 2: Test trực tiếp từ code

Tạo một script test đơn giản:

```typescript
// test-backup.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { BackupService } from './backup/backup.service';

async function testBackup() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const backupService = app.get(BackupService);
  
  console.log('Starting backup test...');
  try {
    await backupService.performBackup();
    console.log('Backup completed successfully!');
  } catch (error) {
    console.error('Backup failed:', error);
  } finally {
    await app.close();
  }
}

testBackup();
```

Chạy:
```bash
npx ts-node test-backup.ts
```

## Cách 3: Test qua Swagger UI

1. Khởi động server
2. Mở Swagger UI: `http://localhost:4002/api-docs`
3. Tìm endpoint `POST /api/v1/backup/trigger` hoặc `POST /api/v1/backup/test`
4. Click "Try it out" và "Execute"

## Kiểm tra kết quả

### 1. Xem logs trong console:
```
[BackupService] Starting daily database backup...
[BackupService] Creating backup: db-backup-2024-12-19.sql.gz
[BackupService] Backup file created: /tmp/db-backup-2024-12-19.sql.gz (15.23 MB)
[BackupService] Uploading backup to Google Drive...
[BackupService] Backup uploaded successfully to gdrive:db-backup
[BackupService] Cleaning up old backups (>30 days)...
[BackupService] Backup completed successfully in 45.32s
```

### 2. Kiểm tra Telegram:
Bạn sẽ nhận được message:
```
✅ Backup thành công!
📅 Ngày: 2024-12-19
⏱️ Thời gian: 45.32s
📦 File: db-backup-2024-12-19.sql.gz
```

### 3. Kiểm tra Google Drive:
```bash
# List files trên Google Drive
rclone ls gdrive:db-backup

# Kiểm tra file mới nhất
rclone ls gdrive:db-backup --max-age 1d
```

### 4. Kiểm tra file local (nếu backup chưa xong):
```bash
ls -lh /tmp/db-backup-*.sql.gz
```

## Troubleshooting

### Lỗi: "mysqldump: command not found"
```bash
# Cài đặt mysql-client
# Ubuntu/Debian:
sudo apt-get install mysql-client

# macOS:
brew install mysql-client
```

### Lỗi: "rclone: command not found"
```bash
# Cài đặt rclone
curl https://rclone.org/install.sh | sudo bash

# Cấu hình
rclone config
```

### Lỗi: "Failed to upload to Google Drive"
- Kiểm tra rclone đã được cấu hình: `rclone listremotes`
- Test upload thủ công: `rclone copy /tmp/test.txt gdrive:db-backup`
- Kiểm tra `RCLONE_REMOTE` và `RCLONE_BACKUP_PATH` trong `.env`

### Không nhận được Telegram notification
- Kiểm tra `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID` trong `.env`
- Test bot: `curl https://api.telegram.org/bot<TOKEN>/getMe`
- Test gửi message: `curl -X POST https://api.telegram.org/bot<TOKEN>/sendMessage -d "chat_id=<CHAT_ID>&text=test"`

## Lưu ý

- Endpoint `/backup/test` là public, nên disable trong production hoặc dùng secret key
- Backup chạy trong background, response sẽ trả về ngay lập tức
- Kiểm tra logs hoặc Telegram để biết kết quả
- File backup local sẽ tự động xóa sau khi upload thành công

