import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from 'src/auth/decorators/current-user.decorator';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ROLE } from 'src/role/role.constant';
import { User } from 'src/user/entities/user.entity';
import { CreateWithdrawalRequestDto } from './dto/create-withdrawal-request.dto';
import { UpdateWithdrawalStatusDto } from './dto/update-withdrawal-status.dto';
import { UploadWithdrawalBillsDto } from './dto/upload-withdrawal-bills.dto';
import {
  GetAllWalletTransactionsDto,
  GetWalletTransactionsDto,
} from './dto/get-wallet-transactions.dto';
import { GetWithdrawalRequestsDto } from './dto/get-withdrawal-requests.dto';
import { Wallet } from './entities/wallet.entity';
import { WithdrawalRequest } from './entities/withdrawal-request.entity';
import { WalletService } from './wallet.service';

@ApiTags('Wallet')
@ApiBearerAuth('jwt')
@UseGuards(JwtAuthGuard)
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  // ==================== USER ENDPOINTS ====================

  @Get('me')
  @ApiOperation({ summary: 'Lấy ví của user hiện tại' })
  @ApiResponse({ status: 200, type: Wallet })
  async getMyWallet(@CurrentUser() user: User) {
    return this.walletService.getMyWallet(user.id);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Get wallet transactions' })
  async getTransactions(
    @CurrentUser() user: User,
    @Query() query: GetWalletTransactionsDto,
  ) {
    const wallet = await this.walletService.getMyWallet(user.id);
    return this.walletService.getTransactions(wallet.id, query);
  }

  @Post('withdrawal-requests')
  @ApiOperation({ summary: 'Create withdrawal request' })
  @ApiResponse({ status: 201, type: WithdrawalRequest })
  async createWithdrawalRequest(
    @CurrentUser() user: { id: number },
    @Body() dto: CreateWithdrawalRequestDto,
  ) {
    return this.walletService.createWithdrawalRequest(user.id, dto);
  }

  @Get('withdrawal-requests')
  @ApiOperation({ summary: 'Get my withdrawal requests' })
  async getMyWithdrawalRequests(
    @CurrentUser() user: User,
    @Query() query: GetWithdrawalRequestsDto,
  ) {
    return this.walletService.getMyWithdrawalRequests(user.id, query);
  }

  // ==================== ADMIN ENDPOINTS ====================

  @Get('admin/users/:userId')
  @UseGuards(RolesGuard)
  @Roles(ROLE.MANAGER, ROLE.ASSISTANT, ROLE.SUPER_ADMIN)
  @ApiOperation({ summary: 'Admin: view user wallet' })
  @ApiResponse({ status: 200, type: Wallet })
  async getUserWallet(@Param('userId', ParseIntPipe) userId: number) {
    return this.walletService.getUserWallet(userId);
  }

  @Get('admin/transactions')
  @UseGuards(RolesGuard)
  @Roles(ROLE.MANAGER, ROLE.ASSISTANT, ROLE.SUPER_ADMIN)
  @ApiOperation({
    summary: 'Admin: lấy tất cả giao dịch ví, hỗ trợ filter theo userId',
  })
  async getAllTransactions(@Query() query: GetAllWalletTransactionsDto) {
    return this.walletService.getAllTransactions(query);
  }

  @Get('admin/withdrawal-requests')
  @UseGuards(RolesGuard)
  @Roles(ROLE.MANAGER, ROLE.ASSISTANT, ROLE.SUPER_ADMIN)
  @ApiOperation({ summary: 'Admin: list all withdrawal requests' })
  async getAllWithdrawalRequests(@Query() query: GetWithdrawalRequestsDto) {
    return this.walletService.getAllWithdrawalRequests(query);
  }

  @Patch('admin/withdrawal-requests/:id/status')
  @UseGuards(RolesGuard)
  @Roles(ROLE.MANAGER, ROLE.ASSISTANT, ROLE.SUPER_ADMIN)
  @ApiOperation({ summary: 'Admin: cập nhật trạng thái yêu cầu rút tiền' })
  @ApiResponse({ status: 200, type: WithdrawalRequest })
  async updateWithdrawalStatus(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
    @Body() dto: UpdateWithdrawalStatusDto,
  ) {
    return this.walletService.updateWithdrawalStatus(id, user.id, dto);
  }

  @Post('admin/withdrawal-requests/:id/bills')
  @UseGuards(RolesGuard)
  @Roles(ROLE.MANAGER, ROLE.ASSISTANT, ROLE.SUPER_ADMIN)
  @ApiOperation({ summary: 'Admin: đính kèm bill chuyển khoản cho yêu cầu rút tiền' })
  @ApiResponse({ status: 201, type: WithdrawalRequest })
  async uploadWithdrawalBills(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UploadWithdrawalBillsDto,
  ) {
    return this.walletService.uploadWithdrawalBills(id, dto.fileIds);
  }
}
