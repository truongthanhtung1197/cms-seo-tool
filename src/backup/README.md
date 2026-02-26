# Backup Module - Database Backup Tự Động

Module này thực hiện backup database tự động hàng ngày và upload lên Google Drive.

## Tính năng

- ✅ Backup database mỗi ngày lúc 02:00 sáng (theo múi giờ Asia/Ho_Chi_Minh)
- ✅ Tự động nén file backup bằng gzip
- ✅ Upload lên Google Drive bằng rclone
- ✅ Tự động xóa các file backup cũ hơn 30 ngày
- ✅ Gửi thông báo trạng thái qua Telegram
- ✅ Có thể bật/tắt cron bằng environment variable
- ✅ Logging chi tiết cho debugging

## Cấu hình Environment Variables

Thêm các biến sau vào file `.env`:

```env
# Database Configuration (đã có sẵn)
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=your_password
DB_NAME=your_database_name

# Backup Configuration
ENABLE_CRON=true                    # Bật/tắt cron job (true/false)
RCLONE_REMOTE=gdrive                # Tên remote rclone (mặc định: gdrive)
RCLONE_BACKUP_PATH=db-backup        # Đường dẫn trên Google Drive (mặc định: db-backup)

# Telegram Notification (đã có sẵn)
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id       # Chat ID để nhận thông báo backup
```

## Yêu cầu hệ thống

1. **mysqldump**: Phải được cài đặt và có trong PATH

   ```bash
   # Kiểm tra
   which mysqldump

   # Cài đặt (Ubuntu/Debian)
   sudo apt-get install mysql-client

   # Cài đặt (macOS)
   brew install mysql-client
   ```

2. **gzip**: Thường đã có sẵn trên Linux/macOS

3. **rclone**: Phải được cài đặt và cấu hình

   ```bash
   # Cài đặt rclone
   curl https://rclone.org/install.sh | sudo bash

   # Cấu hình Google Drive remote
   rclone config
   # Chọn "New remote"
   # Tên: gdrive (hoặc tên bạn muốn, phải khớp với RCLONE_REMOTE)
   # Type: drive
   # Follow hướng dẫn để authenticate với Google Drive
   ```

## Cấu trúc file backup

- **Tên file**: `db-backup-YYYY-MM-DD.sql.gz`
- **Vị trí tạm**: `/tmp/db-backup-YYYY-MM-DD.sql.gz`
- **Vị trí trên Google Drive**: `gdrive:db-backup/db-backup-YYYY-MM-DD.sql.gz`

## Quy trình backup

1. **02:00 sáng mỗi ngày**: Cron job tự động chạy
2. **Dump database**: Sử dụng `mysqldump` với các options:
   - `--single-transaction`: Đảm bảo consistency
   - `--routines`: Backup stored procedures
   - `--triggers`: Backup triggers
   - `--events`: Backup events
3. **Nén file**: Tự động nén bằng `gzip`
4. **Upload**: Upload lên Google Drive bằng `rclone copy`
5. **Cleanup**: Xóa các file cũ hơn 30 ngày trên Google Drive
6. **Cleanup local**: Xóa file tạm trên server
7. **Notification**: Gửi thông báo kết quả qua Telegram

## Logging

Module sử dụng NestJS Logger với các mức log:

- `log`: Thông tin chung (backup bắt đầu, thành công)
- `warn`: Cảnh báo (không có file để xóa, notification failed)
- `error`: Lỗi nghiêm trọng (backup failed)
- `debug`: Thông tin chi tiết (commands, file paths)

## Testing

Để test backup thủ công (không cần chờ cron):

```typescript
// Trong một service hoặc controller
constructor(private readonly backupService: BackupService) {}

async testBackup() {
  await this.backupService.triggerManualBackup();
}
```

## Troubleshooting

### Backup không chạy

- Kiểm tra `ENABLE_CRON=true` trong `.env`
- Kiểm tra logs để xem có lỗi gì không
- Đảm bảo server đang chạy đúng múi giờ

### Lỗi mysqldump

- Kiểm tra `mysqldump` có trong PATH: `which mysqldump`
- Kiểm tra database credentials trong `.env`
- Kiểm tra quyền truy cập database

### Lỗi rclone

- Kiểm tra rclone đã được cấu hình: `rclone listremotes`
- Kiểm tra remote name khớp với `RCLONE_REMOTE`
- Test upload thủ công: `rclone copy /tmp/test.txt gdrive:db-backup`

### Không nhận được Telegram notification

- Kiểm tra `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID`
- Kiểm tra bot có quyền gửi message đến chat ID
- Xem logs để biết lỗi cụ thể

## Lưu ý Production

1. **Chỉ chạy trên 1 instance**: Đảm bảo `ENABLE_CRON=true` chỉ được set trên 1 server
2. **Monitoring**: Nên setup monitoring để alert khi backup failed
3. **Disk space**: Đảm bảo `/tmp` có đủ dung lượng
4. **Network**: Đảm bảo server có thể kết nối đến Google Drive API
5. **Security**: Không commit file `.env` vào git
6. **Backup verification**: Nên định kỳ test restore từ backup để đảm bảo backup hoạt động đúng
