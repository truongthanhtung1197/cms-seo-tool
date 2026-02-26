import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BackupService } from './backup.service';

@ApiTags('Backup')
@Controller('backup')
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  // @Post('trigger')
  // @UseGuards(JwtAuthGuard)
  // @ApiBearerAuth('jwt')
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({
  //   summary: 'Trigger manual database backup (Protected)',
  //   description:
  //     'Thực hiện backup database thủ công. Backup sẽ được upload lên Google Drive và gửi thông báo qua Telegram. Yêu cầu authentication.',
  // })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Backup đã được trigger thành công',
  //   schema: {
  //     type: 'object',
  //     properties: {
  //       message: { type: 'string', example: 'Backup process started' },
  //       timestamp: { type: 'string', example: '2024-12-19T12:00:00.000Z' },
  //     },
  //   },
  // })
  // @ApiResponse({
  //   status: 500,
  //   description: 'Backup failed',
  // })
  // async triggerBackup() {
  //   // Chạy backup trong background để không block request
  //   this.backupService.performBackup().catch((error) => {
  //     // Error đã được log trong service
  //     console.error('Backup error:', error);
  //   });

  //   return {
  //     message: 'Backup process started. Check logs or Telegram for status.',
  //     timestamp: new Date().toISOString(),
  //   };
  // }

  // @Post('test')
  // @Public()
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({
  //   summary: 'Test backup (Public - for testing only)',
  //   description:
  //     'Endpoint public để test backup nhanh. Nên disable trong production. Có thể dùng secret key để bảo vệ.',
  // })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Backup test started',
  // })
  // async testBackup(@Query('key') key?: string) {
  //   // Optional: Kiểm tra secret key nếu muốn bảo vệ endpoint này
  //   const secretKey = process.env.BACKUP_TEST_KEY;
  //   if (secretKey && key !== secretKey) {
  //     return {
  //       error: 'Invalid secret key',
  //       message: 'Provide ?key=your_secret_key in query string',
  //     };
  //   }

  //   // Chạy backup trong background
  //   this.backupService.performBackup().catch((error) => {
  //     console.error('Backup error:', error);
  //   });

  //   return {
  //     message: 'Backup test started. Check logs or Telegram for status.',
  //     timestamp: new Date().toISOString(),
  //     note: 'This is a test endpoint. Use /backup/trigger for production.',
  //   };
  // }

  // @Get('status')
  // @ApiOperation({
  //   summary: 'Get backup configuration status',
  //   description: 'Kiểm tra cấu hình backup (không thực hiện backup)',
  // })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Backup configuration status',
  //   schema: {
  //     type: 'object',
  //     properties: {
  //       cronEnabled: { type: 'boolean' },
  //       databaseConfigured: { type: 'boolean' },
  //       rcloneConfigured: { type: 'boolean' },
  //       telegramConfigured: { type: 'boolean' },
  //     },
  //   },
  // })
  // async getStatus() {
  //   // Lấy thông tin từ service (cần thêm method trong service)
  //   return {
  //     message: 'Use POST /backup/trigger to start a backup',
  //     note: 'Check environment variables and logs for detailed configuration',
  //   };
  // }
}
