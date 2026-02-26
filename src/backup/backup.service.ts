import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { exec } from 'child_process';
import { existsSync, unlink } from 'fs';
import { join } from 'path';
import { promisify } from 'util';

const execAsync = promisify(exec);

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);
  private readonly isCronEnabled: boolean;
  private readonly dbHost: string;
  private readonly dbPort: number;
  private readonly dbUsername: string;
  private readonly dbPassword: string;
  private readonly dbName: string;
  private readonly rcloneRemote: string;
  private readonly rclonePath: string;
  private readonly telegramChatId: string;
  private readonly tempDir: string = '/tmp';

  constructor(private readonly configService: ConfigService) {
    this.isCronEnabled =
      this.configService.get<string>('ENABLE_CRON', 'false').toLowerCase() ===
      'true';
    this.dbHost = this.configService.get<string>('DB_HOST', 'localhost');
    this.dbPort = this.configService.get<number>('DB_PORT', 3306);
    this.dbUsername = this.configService.get<string>('DB_USERNAME', 'root');
    this.dbPassword = this.configService.get<string>('DB_PASSWORD', '');
    this.dbName = this.configService.get<string>('DB_NAME', '');
    this.rcloneRemote = this.configService.get<string>(
      'RCLONE_REMOTE',
      'gdrive',
    );
    this.rclonePath = this.configService.get<string>(
      'RCLONE_BACKUP_PATH',
      'db-backup',
    );
    this.telegramChatId = this.configService.get<string>(
      'TELEGRAM_CHAT_ID',
      '',
    );

    if (!this.isCronEnabled) {
      this.logger.warn(
        'Backup cron is disabled. Set ENABLE_CRON=true to enable automatic backups.',
      );
    }
  }

  /**
   * Cron job chạy mỗi ngày lúc 02:00 sáng
   * Format: second minute hour day month dayOfWeek
   */
  @Cron('0 0 2 * * *', {
    name: 'daily-backup',
    timeZone: 'Asia/Ho_Chi_Minh',
  })
  async handleDailyBackup() {
    if (!this.isCronEnabled) {
      this.logger.debug('Backup cron is disabled, skipping...');
      return;
    }

    this.logger.log('Starting daily database backup...');
    await this.performBackup();
  }

  /**
   * Thực hiện backup database
   */
  async performBackup(): Promise<void> {
    const startTime = Date.now();
    let backupFilePath: string | null = null;

    try {
      // Validate configuration
      if (!this.dbName) {
        throw new Error('DB_NAME is not configured');
      }

      // Tạo tên file backup
      const date = new Date();
      const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD
      const backupFileName = `db-backup-${dateStr}.sql.gz`;
      backupFilePath = join(this.tempDir, backupFileName);

      this.logger.log(`Creating backup: ${backupFileName}`);

      // Bước 1: Dump database và gzip
      await this.createDatabaseDump(backupFilePath);

      // Bước 2: Upload lên Google Drive
      this.logger.log('Uploading backup to Google Drive...');
      await this.uploadToGoogleDrive(backupFilePath);

      // Bước 3: Xóa các file backup cũ (>30 ngày)
      this.logger.log('Cleaning up old backups (>30 days)...');
      await this.cleanupOldBackups();

      // Bước 4: Xóa file local
      await this.deleteLocalFile(backupFilePath);
      backupFilePath = null;

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      const successMessage = `✅ Backup thành công!\n📅 Ngày: ${dateStr}\n⏱️ Thời gian: ${duration}s\n📦 File: ${backupFileName}`;

      this.logger.log(`Backup completed successfully in ${duration}s`);
      await this.sendTelegramNotification(successMessage);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Backup failed: ${errorMessage}`, error);

      const failureMessage = `❌ Backup thất bại!\n📅 Ngày: ${new Date().toISOString().split('T')[0]}\n🔴 Lỗi: ${errorMessage}`;
      await this.sendTelegramNotification(failureMessage);

      // Cleanup local file nếu có lỗi
      if (backupFilePath) {
        await this.deleteLocalFile(backupFilePath);
      }

      throw error;
    }
  }

  /**
   * Tạo database dump và nén bằng gzip
   */
  private async createDatabaseDump(outputPath: string): Promise<void> {
    // Tạo mysqldump command với pipe để gzip
    // Sử dụng MYSQL_PWD environment variable để tránh password trong command line
    // Sử dụng --single-transaction để đảm bảo consistency
    // Sử dụng --routines và --triggers để backup stored procedures và triggers
    const mysqldumpArgs = [
      `--host=${this.dbHost}`,
      `--port=${this.dbPort}`,
      `--user=${this.dbUsername}`,
      '--single-transaction',
      '--routines',
      '--triggers',
      '--events',
      '--quick',
      '--lock-tables=false',
      this.dbName,
    ];

    // Sử dụng shell để chạy pipe command
    const mysqldumpCommand = `mysqldump ${mysqldumpArgs.join(' ')} | gzip > "${outputPath}"`;

    this.logger.debug(`Executing: mysqldump ... | gzip > ${outputPath}`);

    try {
      const { stdout, stderr } = await execAsync(mysqldumpCommand, {
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
        shell: '/bin/bash', // Sử dụng bash để hỗ trợ pipe
        env: {
          ...process.env,
          MYSQL_PWD: this.dbPassword, // Sử dụng MYSQL_PWD để tránh password trong command line
        },
      });

      if (stdout) {
        this.logger.debug(`mysqldump stdout: ${stdout}`);
      }

      if (
        stderr &&
        !stderr.includes('Warning') &&
        !stderr.includes('Using a password')
      ) {
        // mysqldump thường output warnings vào stderr, nhưng không phải lỗi
        // "Using a password" warning là bình thường khi dùng MYSQL_PWD
        this.logger.warn(`mysqldump stderr: ${stderr}`);
      }

      // Kiểm tra file đã được tạo
      if (!existsSync(outputPath)) {
        throw new Error('Backup file was not created');
      }

      // Kiểm tra file size
      const { stat } = await import('fs/promises');
      const stats = await stat(outputPath);
      const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);
      this.logger.log(`Backup file created: ${outputPath} (${fileSizeMB} MB)`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to create database dump: ${errorMessage}`);
    }
  }

  /**
   * Upload file backup lên Google Drive bằng rclone
   */
  private async uploadToGoogleDrive(filePath: string): Promise<void> {
    const remotePath = `${this.rcloneRemote}:${this.rclonePath}`;
    const rcloneCommand = `rclone copy "${filePath}" "${remotePath}" --progress`;

    this.logger.debug(`Executing: ${rcloneCommand}`);

    try {
      const { stdout, stderr } = await execAsync(rcloneCommand, {
        maxBuffer: 10 * 1024 * 1024,
      });

      if (stdout) {
        this.logger.debug(`rclone stdout: ${stdout}`);
      }

      if (stderr) {
        this.logger.debug(`rclone stderr: ${stderr}`);
      }

      this.logger.log(`Backup uploaded successfully to ${remotePath}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to upload to Google Drive: ${errorMessage}`);
    }
  }

  /**
   * Xóa các file backup cũ hơn 30 ngày trên Google Drive
   */
  private async cleanupOldBackups(): Promise<void> {
    const remotePath = `${this.rcloneRemote}:${this.rclonePath}`;
    const rcloneCommand = `rclone delete "${remotePath}" --min-age 30d --dry-run`;

    // Trước tiên, list các file sẽ bị xóa (dry-run)
    try {
      const { stdout } = await execAsync(rcloneCommand, {
        maxBuffer: 10 * 1024 * 1024,
      });

      if (stdout) {
        this.logger.debug(`Files to be deleted (dry-run):\n${stdout}`);
      }
    } catch (error) {
      // Nếu không có file nào để xóa, rclone sẽ trả về error, không sao
      this.logger.debug('No old files to delete or error checking: ' + error);
    }

    // Thực hiện xóa thật
    const deleteCommand = `rclone delete "${remotePath}" --min-age 30d`;
    try {
      const { stdout, stderr } = await execAsync(deleteCommand, {
        maxBuffer: 10 * 1024 * 1024,
      });

      if (stdout) {
        this.logger.log(`Deleted old backups:\n${stdout}`);
      }

      if (stderr) {
        this.logger.debug(`rclone delete stderr: ${stderr}`);
      }
    } catch (error) {
      // Nếu không có file nào để xóa, rclone sẽ trả về error, không sao
      this.logger.debug('No old files to delete: ' + error);
    }
  }

  /**
   * Xóa file backup local
   */
  private async deleteLocalFile(filePath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!existsSync(filePath)) {
        this.logger.debug(
          `File does not exist, skipping deletion: ${filePath}`,
        );
        resolve();
        return;
      }

      unlink(filePath, (error) => {
        if (error) {
          this.logger.warn(`Failed to delete local file ${filePath}: ${error}`);
          // Không throw error vì file local có thể được xóa sau
          resolve();
        } else {
          this.logger.debug(`Local file deleted: ${filePath}`);
          resolve();
        }
      });
    });
  }

  /**
   * Gửi thông báo qua Telegram
   */
  private async sendTelegramNotification(message: string): Promise<void> {
    if (!this.telegramChatId) {
      this.logger.debug(
        'TELEGRAM_CHAT_ID not configured, skipping notification',
      );
      return;
    }

    try {
      const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
      if (!token) {
        this.logger.debug(
          'TELEGRAM_BOT_TOKEN not configured, skipping notification',
        );
        return;
      }

      const url = `https://api.telegram.org/bot${token}/sendMessage`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: this.telegramChatId,
          text: message,
          parse_mode: 'HTML',
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.warn(
          `Failed to send Telegram notification: ${response.status} - ${errorText}`,
        );
      } else {
        this.logger.debug('Telegram notification sent successfully');
      }
    } catch (error) {
      // Không throw error vì notification không phải critical
      this.logger.warn(
        `Failed to send Telegram notification: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Method để trigger backup thủ công (cho testing hoặc admin)
   */
  async triggerManualBackup(): Promise<void> {
    this.logger.log('Manual backup triggered');
    return this.performBackup();
  }
}
