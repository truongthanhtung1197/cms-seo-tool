import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { File } from 'src/file/entities/file.entity';
import { FILE_RELATION_TYPE } from 'src/shared/constants/file.constant';
import {
  WALLET_REFERENCE_TYPE,
  WALLET_TRANSACTION_TYPE,
  WITHDRAWAL_STATUS,
} from 'src/shared/constants/wallet.constant';
import { AbstractTransactionService } from 'src/shared/services/abstract-transaction.service';
import { User } from 'src/user/entities/user.entity';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CreateWithdrawalRequestDto } from './dto/create-withdrawal-request.dto';
import {
  GetAllWalletTransactionsDto,
  GetWalletTransactionsDto,
} from './dto/get-wallet-transactions.dto';
import { GetWithdrawalRequestsDto } from './dto/get-withdrawal-requests.dto';
import { UpdateWithdrawalStatusDto } from './dto/update-withdrawal-status.dto';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { Wallet } from './entities/wallet.entity';
import { WithdrawalRequest } from './entities/withdrawal-request.entity';

const ALLOWED_SORT_FIELDS_TXN = ['createdAt', 'amount', 'type'];
const ALLOWED_SORT_FIELDS_WR = ['createdAt', 'amount', 'status'];

@Injectable()
export class WalletService extends AbstractTransactionService {
  constructor(
    @InjectDataSource() dataSource: DataSource,
    @InjectRepository(Wallet)
    private walletRepository: Repository<Wallet>,
    @InjectRepository(WalletTransaction)
    private walletTransactionRepository: Repository<WalletTransaction>,
    @InjectRepository(WithdrawalRequest)
    private withdrawalRequestRepository: Repository<WithdrawalRequest>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {
    super(dataSource);
  }

  // Get or create wallet for a user. When manager is provided, runs within that transaction.
  async getOrCreateWallet(
    userId: number,
    manager?: EntityManager,
  ): Promise<Wallet> {
    const repo = manager
      ? manager.getRepository(Wallet)
      : this.walletRepository;

    let wallet = await repo.findOne({ where: { userId } });

    if (!wallet) {
      wallet = repo.create({ userId, balance: 0, currency: 'VND' });
      wallet = await repo.save(wallet);
    }

    return wallet;
  }

  // Credit wallet from completed order. MUST be called with the existing transaction's manager.
  // Uses pessimistic lock + idempotency check.
  async creditFromOrder(
    userId: number,
    orderId: number,
    amount: number,
    manager: EntityManager,
  ): Promise<WalletTransaction | null> {
    if (amount <= 0) {
      return null;
    }

    // Ensure wallet exists
    await this.getOrCreateWallet(userId, manager);

    // Idempotency: check if already credited for this order
    const existing = await manager.findOne(WalletTransaction, {
      where: {
        referenceType: WALLET_REFERENCE_TYPE.ORDER,
        referenceId: orderId,
        type: WALLET_TRANSACTION_TYPE.ORDER_COMPLETED,
      },
    });

    if (existing) {
      return existing;
    }

    // Pessimistic lock on wallet
    const wallet = await manager.findOne(Wallet, {
      where: { userId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!wallet) {
      return null;
    }

    const balanceBefore = Number(wallet.balance);
    const balanceAfter = balanceBefore + amount;

    // Create transaction record
    const txn = manager.create(WalletTransaction, {
      walletId: wallet.id,
      type: WALLET_TRANSACTION_TYPE.ORDER_COMPLETED,
      amount,
      balanceBefore,
      balanceAfter,
      referenceType: WALLET_REFERENCE_TYPE.ORDER,
      referenceId: orderId,
      description: `Hoa hong don hang #${orderId}`,
    });

    await manager.save(txn);

    // Update balance
    wallet.balance = balanceAfter;
    await manager.save(wallet);

    return txn;
  }

  // Get current user's wallet (lazy-create)
  async getMyWallet(userId: number): Promise<Wallet> {
    return this.getOrCreateWallet(userId);
  }

  // Admin: get any user's wallet
  async getUserWallet(userId: number): Promise<Wallet> {
    const wallet = await this.walletRepository.findOne({
      where: { userId },
      relations: ['user'],
    });

    if (!wallet) {
      throw new NotFoundException('Không tìm thấy ví của người dùng này');
    }

    return wallet;
  }

  // Get paginated transactions for a wallet
  async getTransactions(
    walletId: number,
    query: GetWalletTransactionsDto,
  ): Promise<{
    data: WalletTransaction[];
    total: number;
    page: number;
    limit: number;
  }> {
    const { page = 1, limit = 10, type, sortBy, sortOrder } = query;

    const qb = this.walletTransactionRepository
      .createQueryBuilder('txn')
      .where('txn.wallet_id = :walletId', { walletId });

    if (type) {
      qb.andWhere('txn.type = :type', { type });
    }

    const orderField =
      sortBy && ALLOWED_SORT_FIELDS_TXN.includes(sortBy) ? sortBy : 'createdAt';
    const orderDir = sortOrder || 'DESC';
    qb.orderBy(`txn.${orderField}`, orderDir);

    qb.skip((page - 1) * limit).take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, limit, page };
  }

  // Admin: get all transactions across all wallets, filterable by userId (partnerId)
  async getAllTransactions(query: GetAllWalletTransactionsDto): Promise<{
    data: WalletTransaction[];
    total: number;
    page: number;
    limit: number;
  }> {
    const { page = 1, limit = 10, type, userId, sortBy, sortOrder } = query;

    const qb = this.walletTransactionRepository
      .createQueryBuilder('txn')
      .leftJoin('txn.wallet', 'wallet')
      .addSelect(['wallet.id', 'wallet.userId']);

    if (userId) {
      qb.andWhere('wallet.user_id = :userId', { userId: Number(userId) });
    }

    if (type) {
      qb.andWhere('txn.type = :type', { type });
    }

    const orderField =
      sortBy && ALLOWED_SORT_FIELDS_TXN.includes(sortBy) ? sortBy : 'createdAt';
    const orderDir = sortOrder || 'DESC';
    qb.orderBy(`txn.${orderField}`, orderDir);

    qb.skip((page - 1) * limit).take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  // User creates a withdrawal request
  async createWithdrawalRequest(
    userId: number,
    dto: CreateWithdrawalRequestDto,
  ): Promise<WithdrawalRequest> {
    // Auto-fill bank info from user profile if not provided
    const userProfile = await this.userRepository.findOne({
      where: { id: userId },
    });
    const bankName = dto.bankName || userProfile?.bankName;
    const bankNumber = dto.bankNumber || userProfile?.bankNumber;
    const bankNameInCard = dto.bankNameInCard || userProfile?.bankNameInCard;
    const usdt = dto.usdt || userProfile?.usdt || null;

    if ((!bankName || !bankNumber || !bankNameInCard) && !usdt) {
      throw new BadRequestException(
        'Thiếu thông tin ngân hàng. Vui lòng nhập hoặc cập nhật trong hồ sơ cá nhân.',
      );
    }

    return this.executeInTransaction(async (_queryRunner, manager) => {
      const wallet = await manager.findOne(Wallet, {
        where: { userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!wallet) {
        throw new NotFoundException('Không tìm thấy ví. Chưa có thu nhập nào.');
      }

      const balance = Number(wallet.balance);
      if (dto.amount > balance) {
        throw new BadRequestException(`Số dư không đủ. Hiện tại: ${balance}`);
      }

      // Check pending + approved withdrawals (chưa hoàn tất, tiền chưa trừ)
      const holdTotal = await manager
        .createQueryBuilder(WithdrawalRequest, 'wr')
        .select('COALESCE(SUM(wr.amount), 0)', 'total')
        .where('wr.wallet_id = :walletId', { walletId: wallet.id })
        .andWhere('wr.status IN (:...statuses)', {
          statuses: [WITHDRAWAL_STATUS.PENDING, WITHDRAWAL_STATUS.APPROVED],
        })
        .getRawOne();

      const pendingAmount = Number(holdTotal?.total || 0);
      const availableBalance = balance - pendingAmount;

      if (dto.amount > availableBalance) {
        throw new BadRequestException(
          `Số dư khả dụng không đủ. Khả dụng: ${availableBalance} (đang chờ rút: ${pendingAmount})`,
        );
      }

      const request = manager.create(WithdrawalRequest, {
        walletId: wallet.id,
        userId,
        amount: dto.amount,
        note: dto.note || null,
        status: WITHDRAWAL_STATUS.PENDING,
        bankName,
        bankNumber,
        bankNameInCard,
        usdt,
      });

      return manager.save(request);
    });
  }

  // Allowed status transitions (from → to[])
  // PENDING → APPROVED / REJECTED
  // APPROVED → COMPLETED / REJECTED
  // REJECTED, COMPLETED → không cho chuyển nữa
  private readonly statusTransitions: Record<string, WITHDRAWAL_STATUS[]> = {
    [WITHDRAWAL_STATUS.PENDING]: [
      WITHDRAWAL_STATUS.APPROVED,
      WITHDRAWAL_STATUS.REJECTED,
    ],
    [WITHDRAWAL_STATUS.APPROVED]: [
      WITHDRAWAL_STATUS.COMPLETED,
      WITHDRAWAL_STATUS.REJECTED,
    ],
  };

  // Admin: update withdrawal request status (approve / reject / complete)
  async updateWithdrawalStatus(
    requestId: number,
    adminId: number,
    dto: UpdateWithdrawalStatusDto,
  ): Promise<WithdrawalRequest> {
    return this.executeInTransaction(async (_queryRunner, manager) => {
      const request = await manager.findOne(WithdrawalRequest, {
        where: { id: requestId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException('Không tìm thấy yêu cầu rút tiền');
      }

      // Validate transition
      const allowed = this.statusTransitions[request.status];
      if (!allowed || !allowed.includes(dto.status)) {
        throw new BadRequestException(
          `Không thể chuyển từ ${request.status} sang ${dto.status}`,
        );
      }

      // Reject requires reason
      if (dto.status === WITHDRAWAL_STATUS.REJECTED && !dto.rejectionReason) {
        throw new BadRequestException('Vui lòng nhập lý do từ chối');
      }

      // COMPLETED: verify bill uploaded, deduct balance + create wallet transaction
      if (dto.status === WITHDRAWAL_STATUS.COMPLETED) {
        const billCount = await manager.count(FileRelation, {
          where: {
            relatedId: request.id,
            relatedType: FILE_RELATION_TYPE.WITHDRAWAL_BILL,
          },
        });

        if (billCount === 0) {
          throw new BadRequestException(
            'Vui lòng đính kèm bill chuyển khoản trước khi xác nhận hoàn thành',
          );
        }

        const wallet = await manager.findOne(Wallet, {
          where: { id: request.walletId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!wallet) {
          throw new NotFoundException('Không tìm thấy ví');
        }

        const balance = Number(wallet.balance);
        const amount = Number(request.amount);

        if (amount > balance) {
          throw new BadRequestException(
            `Số dư không đủ. Hiện tại: ${balance}, yêu cầu: ${amount}`,
          );
        }

        const txn = manager.create(WalletTransaction, {
          walletId: wallet.id,
          type: WALLET_TRANSACTION_TYPE.WITHDRAWAL,
          amount,
          balanceBefore: balance,
          balanceAfter: balance - amount,
          referenceType: WALLET_REFERENCE_TYPE.WITHDRAWAL_REQUEST,
          referenceId: request.id,
          description: `Rút tiền yêu cầu #${request.id}`,
        });
        await manager.save(txn);

        wallet.balance = balance - amount;
        await manager.save(wallet);
      }

      // Update request
      request.status = dto.status;
      request.reviewedBy = adminId;
      request.reviewedAt = new Date();
      if (dto.status === WITHDRAWAL_STATUS.REJECTED) {
        request.rejectionReason = dto.rejectionReason || null;
      }

      return manager.save(request);
    });
  }

  // Get current user's withdrawal requests (paginated)
  async getMyWithdrawalRequests(
    userId: number,
    query: GetWithdrawalRequestsDto,
  ): Promise<{ data: WithdrawalRequest[]; total: number }> {
    const { page = 1, limit = 10, status, code, sortBy, sortOrder } = query;

    const wallet = await this.walletRepository.findOne({
      where: { userId },
    });

    if (!wallet) {
      return { data: [], total: 0 };
    }

    const qb = this.withdrawalRequestRepository
      .createQueryBuilder('wr')
      .where('wr.wallet_id = :walletId', { walletId: wallet.id })
      .leftJoinAndSelect(
        'wr.fileRelations',
        'fileRelations',
        'fileRelations.relatedType = :billType AND fileRelations.relatedId = wr.id',
        { billType: FILE_RELATION_TYPE.WITHDRAWAL_BILL },
      )
      .leftJoinAndSelect('fileRelations.file', 'file');

    if (status) {
      qb.andWhere('wr.status = :status', { status });
    }

    if (code) {
      qb.andWhere('wr.code LIKE :code', { code: `%${code}%` });
    }

    const orderField =
      sortBy && ALLOWED_SORT_FIELDS_WR.includes(sortBy) ? sortBy : 'createdAt';
    const orderDir = sortOrder || 'DESC';
    qb.orderBy(`wr.${orderField}`, orderDir);

    qb.skip((page - 1) * limit).take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total };
  }

  // Admin: get all withdrawal requests (paginated)
  async getAllWithdrawalRequests(
    query: GetWithdrawalRequestsDto,
  ): Promise<{ data: WithdrawalRequest[]; total: number }> {
    const {
      page = 1,
      limit = 10,
      status,
      code,
      userId,
      sortBy,
      sortOrder,
    } = query;

    const qb = this.withdrawalRequestRepository
      .createQueryBuilder('wr')
      .leftJoinAndSelect('wr.user', 'user')
      .leftJoinAndSelect(
        'wr.fileRelations',
        'fileRelations',
        'fileRelations.relatedType = :billType AND fileRelations.relatedId = wr.id',
        { billType: FILE_RELATION_TYPE.WITHDRAWAL_BILL },
      )
      .leftJoinAndSelect('fileRelations.file', 'file');

    if (status) {
      qb.andWhere('wr.status = :status', { status });
    }

    if (code) {
      qb.andWhere('wr.code LIKE :code', { code: `%${code}%` });
    }

    if (userId) {
      qb.andWhere('wr.user_id = :userId', { userId: Number(userId) });
    }

    const orderField =
      sortBy && ALLOWED_SORT_FIELDS_WR.includes(sortBy) ? sortBy : 'createdAt';
    const orderDir = sortOrder || 'DESC';
    qb.orderBy(`wr.${orderField}`, orderDir);

    qb.skip((page - 1) * limit).take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total };
  }

  // Admin: upload bill files for a withdrawal request
  async uploadWithdrawalBills(
    requestId: number,
    fileIds: number[],
  ): Promise<WithdrawalRequest> {
    return this.executeInTransaction(async (_queryRunner, manager) => {
      const request = await manager.findOne(WithdrawalRequest, {
        where: { id: requestId },
      });

      if (!request) {
        throw new NotFoundException('Không tìm thấy yêu cầu rút tiền');
      }

      const uniqueFileIds = [...new Set(fileIds)];
      const files = await manager.find(File, {
        where: { id: In(uniqueFileIds) },
      });

      if (files.length !== uniqueFileIds.length) {
        throw new BadRequestException('Một số file không tồn tại');
      }

      // Remove old bill relations before adding new ones
      await manager.delete(FileRelation, {
        relatedId: request.id,
        relatedType: FILE_RELATION_TYPE.WITHDRAWAL_BILL,
      });

      for (const file of files) {
        const fileRelation = manager.create(FileRelation, {
          fileId: Number(file.id),
          relatedId: request.id,
          relatedType: FILE_RELATION_TYPE.WITHDRAWAL_BILL,
        });
        await manager.save(FileRelation, fileRelation);
      }

      return manager.findOne(WithdrawalRequest, {
        where: { id: requestId },
        relations: ['fileRelations', 'fileRelations.file'],
      }) as Promise<WithdrawalRequest>;
    });
  }
}
