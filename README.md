# Flow trạng thái đơn hàng

SALE_ORDER
├── → CONFIRMED_BY_TEAM_LEADER (bởi TL/VTL)
│ ├── → CONFIRMED_BY_PARTNER (bởi Partner)
│ │ └── → COMPLETED_BY_PARTNER (bởi Partner)
│ │ ├── → CONFIRMED_COMPLETION_BY_SALE (bởi Sale)
│ │ │ └── → CONFIRMED_COMPLETION_BY_MANAGER (bởi Manager/Assistant)
│ │ └── → CONFIRMED_COMPLETION_BY_MANAGER (bởi Manager/Assistant)
│ ├── → REJECTED_BY_TEAM_LEADER (bởi TL/VTL)
│ └── → CANCELLED_BY_SALE (bởi Sale)
├── → REJECTED_BY_TEAM_LEADER (bởi TL/VTL)
│ └── → CONFIRMED_BY_TEAM_LEADER (bởi TL/VTL)
├── → CANCELLED_BY_SALE (bởi Sale)
│ └── → SALE_ORDER (bởi Sale - khôi phục)
└── → CANCELLED_BY_MANAGER (bởi Manager - từ bất kỳ)

# Flow trạng thái yêu cầu rút tiền:

┌───────────┬───────────┬────────────────────────────┐  
 │ Từ │ Sang │ │  
 ├───────────┼───────────┼────────────────────────────┤  
 │ PENDING │ APPROVED │ Duyệt │  
 ├───────────┼───────────┼────────────────────────────┤  
 │ PENDING │ REJECTED │ Từ chối │  
 ├───────────┼───────────┼────────────────────────────┤  
 │ APPROVED │ COMPLETED │ Trừ tiền + tạo transaction │  
 ├───────────┼───────────┼────────────────────────────┤  
 │ APPROVED │ REJECTED │ Từ chối │  
 ├───────────┼───────────┼────────────────────────────┤  
 │ REJECTED │ — │ Kết thúc │  
 ├───────────┼───────────┼────────────────────────────┤  
 │ COMPLETED │ — │ Kết thúc │  
 └───────────┴───────────┴────────────────────────────┘

# create migration:

npm run migration:create --name=add_avg_rating_and_sold_count_to_service_tables

UpdateWalletsAndCreateWalletTables

# run migration:

#

npm run migration:run

# create new module

nest g resource <moduleName> --no-spec

npm run seed:run -- --name OrderPartnerIdSeeder
