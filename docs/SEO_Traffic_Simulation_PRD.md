# SEO TRAFFIC SIMULATION

## Product Requirements Document (PRD)

> **Version:** 2.1
> **Status:** Confirmed
> **Last Updated:** 2026-02-26
> **Platform:** VPS Server (NestJS)

---

## 1. Tổng quan dự án

Xây dựng hệ thống giả lập traffic SEO, tích hợp vào codebase NestJS CRM hiện tại. Hệ thống sử dụng browser automation (Puppeteer + Stealth) để mô phỏng hành vi người dùng thật. Worker được triển khai phân tán trên nhiều VPS do admin quản lý, giao tiếp qua BullMQ + Redis qua VPN.

**Thiết kế DB extensible:** Shared infrastructure (tools, pricing, proxies, workers) dùng chung cho nhiều tool. Mỗi tool có tables riêng cho business logic cụ thể.

### 1.1. Kiến trúc hệ thống

| Thành phần | Công nghệ | Mô tả |
|---|---|---|
| **API Server** | NestJS (tích hợp codebase hiện tại) | Xử lý logic nghiệp vụ, quản lý campaign, credit, proxy, queue |
| **Worker Engine** | NestJS Microservice + Puppeteer + Stealth | Chạy browser automation headless trên VPS, nhận job từ BullMQ |
| **Database** | MySQL (giữ nguyên) + TypeORM | Lưu campaigns, sessions, proxies, pricing, credit |
| **Queue** | BullMQ + Redis | Phân phối job từ API đến Workers qua VPN |
| **Proxy** | Admin-managed proxy list | Danh sách proxy được admin nhập vào DB, worker lấy trước mỗi phiên |

### 1.2. Mô hình hoạt động

Admin quản lý tất cả VPS. Worker là NestJS microservice, kết nối trực tiếp Redis queue qua WireGuard VPN. User tạo campaign qua API → hệ thống push jobs vào queue → worker tự động nhận và thực thi.

```
┌─────────────────────────────────────────────────┐
│  VPS-Main (API Server)                          │
│  ┌───────────────────────────────────────────┐  │
│  │  NestJS API Server                        │  │
│  │  - Campaign CRUD (Swagger API)            │  │
│  │  - Credit/Wallet management               │  │
│  │  - Proxy management                       │  │
│  │  - Session reporting                      │  │
│  │  - Worker health monitoring               │  │
│  └───────────────┬───────────────────────────┘  │
│                   │                              │
│  ┌────────────────▼──────────────────────────┐  │
│  │  MySQL + Redis (BullMQ)                   │  │
│  └────────────────┬──────────────────────────┘  │
└───────────────────┼──────────────────────────────┘
                    │ WireGuard VPN
        ┌───────────┼───────────┐
        ▼           ▼           ▼
┌──────────┐ ┌──────────┐ ┌──────────┐
│ Worker 1 │ │ Worker 2 │ │ Worker N │
│ (VPS-A)  │ │ (VPS-B)  │ │ (VPS-C)  │
│ NestJS   │ │ NestJS   │ │ NestJS   │
│ Puppeteer│ │ Puppeteer│ │ Puppeteer│
└──────────┘ └──────────┘ └──────────┘
```

---

## 2. Chức năng cốt lõi

### 2.1. Cấu hình Campaign

User tạo campaign qua Swagger API với các thông số:

| Thông số | Giá trị | Ghi chú |
|---|---|---|
| **Từ khóa (Keyword)** | Text input | Từ khóa tìm kiếm (bắt buộc với Google Search, optional với Direct/Social) |
| **Trang web (Domain)** | URL / Domain | Website mục tiêu cần truy cập |
| **Loại traffic** | DIRECT / SOCIAL_REFER / GOOGLE_SEARCH | Nguồn traffic giả lập. Ảnh hưởng giá |
| **Nguồn referrer** | Facebook / X / TikTok / Reddit... | Chỉ với SOCIAL_REFER. User chọn hoặc để trống (system random) |
| **Số lượt chạy (Sessions)** | Số nguyên (1-N) | Số phiên truy cập cần thực thi |
| **Thời gian ở trang chủ** | Số giây | Thời gian lướt tại trang đích đầu tiên |
| **Số lần click nội bộ** | Số nguyên (0-N) | Số link nội bộ click sau khi hết thời gian trang chủ. Ảnh hưởng chi phí |
| **Thời gian ở trang con** | Số giây | Thời gian ở lại mỗi trang con sau khi click nội bộ |
| **Thiết bị giả lập** | Desktop / Mobile | Giả lập loại thiết bị truy cập |

### 2.2. Loại traffic hỗ trợ (MVP - cả 3 loại)

#### A. Google Search (Organic)
Giả lập người dùng tìm kiếm keyword trên Google, tìm domain trong kết quả và click vào.

#### B. Direct Traffic
Giả lập người dùng truy cập trực tiếp URL website (gõ vào thanh địa chỉ).

#### C. Social Referral
Giả lập traffic đến từ mạng xã hội. Set referrer header từ nền tảng social đã chọn.

---

## 3. Luồng thực thi chi tiết

### 3.1. Luồng tạo Campaign

1. User gọi API tạo campaign (keyword, domain, traffic_type, sessions, behavior config)
2. API lấy pricing theo tool + traffic_type từ bảng `tool_pricing`
3. Tính tổng chi phí: `sessions × (base_price + internal_clicks × unit_price)`
4. Check wallet balance >= tổng chi phí
5. Trừ toàn bộ chi phí từ wallet (Pre-pay)
6. Tạo campaign record (status: RUNNING)
7. Push N jobs vào BullMQ queue
8. Response: campaign info + cost breakdown

### 3.2. Luồng Google Search (Worker)

1. Worker nhận job từ BullMQ queue
2. Lấy proxy từ danh sách (random rotation)
3. Khởi tạo browser headless + stealth plugin + proxy
4. Truy cập google.com
5. Gõ keyword từ từ (giả lập typing tự nhiên, random delay giữa các ký tự)
6. Nhấn Enter hoặc click nút Search
7. Scan kết quả tìm kiếm, tìm domain mục tiêu
8. Nếu không tìm thấy → lật sang trang tiếp theo (tối đa 3 trang)
9. Nếu tìm thấy → click vào kết quả
10. Nếu không tìm thấy sau 3 trang → fallback sang DIRECT (truy cập trực tiếp URL)
    - Giá vẫn tính theo GOOGLE_SEARCH (user đã pre-pay)
    - Ghi nhận trong seo_sessions: `fallback_to_direct = true`
11. Đợi page load hoàn tất
12. Thực hiện hành vi trên trang đích (mục 3.5)

### 3.3. Luồng Direct Traffic (Worker)

1. Worker nhận job từ BullMQ queue
2. Lấy proxy từ danh sách (random rotation)
3. Khởi tạo browser headless + stealth plugin + proxy
4. Truy cập trực tiếp URL website (gõ vào thanh địa chỉ)
5. Đợi page load hoàn tất
6. Thực hiện hành vi trên trang đích (mục 3.5)

### 3.4. Luồng Social Referral (Worker)

1. Worker nhận job từ BullMQ queue
2. Lấy proxy từ danh sách (random rotation)
3. Khởi tạo browser headless + stealth plugin + proxy
4. Set referrer header từ nền tảng social đã chọn (hoặc random nếu không chọn)
5. Truy cập URL website với referrer
6. Đợi page load hoàn tất
7. Thực hiện hành vi trên trang đích (mục 3.5)

### 3.5. Hành vi trên trang đích (áp dụng cho tất cả loại traffic)

1. Scroll từ từ, ngẫu nhiên (giả lập đọc nội dung)
2. Ở lại trang chủ theo thời gian đã cài đặt
3. Sau khi hết thời gian trang chủ → click ngẫu nhiên vào link nội bộ (số lần theo cấu hình)
4. Ở lại mỗi trang con theo thời gian đã set
5. Sau khi hoàn tất tất cả trang con → đóng trình duyệt, xóa cache
6. Cập nhật session result → API xử lý credit

### 3.6. Tính phí (Credit System)

```
Chi phí 1 session = tool_pricing[traffic_type].base_price
                  + (internal_clicks × tool_pricing[traffic_type].unit_price)
Tổng chi phí campaign = sessions × chi_phí_1_session
```

**Flow credit:**
- Tạo campaign → trừ toàn bộ từ wallet (Pre-pay)
- Session thành công → giữ credit đã trừ
- Session thất bại (sau retry) → hoàn credit session đó về wallet
- Admin cấu hình pricing per traffic type qua API

**Ví dụ pricing:**

| Traffic Type | base_price | unit_price | 50 sessions × 3 clicks | Tổng |
|---|---|---|---|---|
| DIRECT | 300 | 50 | 50 × (300 + 3×50) | 22,500 |
| SOCIAL_REFER | 400 | 80 | 50 × (400 + 3×80) | 32,000 |
| GOOGLE_SEARCH | 500 | 100 | 50 × (500 + 3×100) | 40,000 |

---

## 4. Báo cáo & Log

Sau mỗi session, hệ thống ghi nhận:

| Thông tin | Mô tả |
|---|---|
| **Trạng thái** | Thành công / Thất bại (kèm lý do nếu lỗi) |
| **Thời gian truy cập** | Timestamp bắt đầu và kết thúc phiên |
| **Thiết bị** | Desktop / Mobile (User-Agent đã dùng) |
| **Trình duyệt** | Chrome version giả lập |
| **IP truy cập** | IP proxy đã sử dụng |
| **Vị trí tìm thấy (Google)** | Trang mấy, kết quả thứ mấy (chỉ Google Search) |
| **Nguồn referrer** | Nền tảng social (chỉ Social Referral) |
| **Số trang đã truy cập** | Trang chủ + số trang con đã click |
| **Tổng thời gian phiên** | Tổng thời gian từ lúc bắt đầu đến đóng browser |

---

## 5. Yêu cầu kỹ thuật

### 5.1. Anti-Detection

| Kỹ thuật | Chi tiết |
|---|---|
| **Stealth Plugin** | puppeteer-extra-plugin-stealth: ẩn navigator.webdriver, giả lập plugins, languages, WebGL |
| **Random Delay** | Delay ngẫu nhiên giữa mọi hành động (typing, click, scroll) |
| **Browser Fingerprint** | Random User-Agent, screen size, timezone, language cho mỗi phiên |
| **Proxy Rotation** | Mỗi phiên sử dụng proxy khác nhau từ danh sách admin. Fallback về IP VPS nếu proxy lỗi |
| **Headless Mode** | Chạy headless mặc định trên VPS, stealth plugin xử lý dấu hiệu headless |

### 5.2. Threads & Hiệu năng

| Thông số | Giá trị |
|---|---|
| **Số threads đồng thời** | Cấu hình qua env WORKER_CONCURRENCY (3-5 threads/VPS tuỳ tài nguyên) |
| **RAM ước tính** | ~150-200MB / thread (headless Chrome) |
| **VPS tối thiểu** | 2 vCPU, 4GB RAM (cho 3 threads) |
| **VPS khuyên dùng** | 4 vCPU, 8GB RAM (cho 5 threads) |

### 5.3. Proxy Management

- Admin nhập danh sách proxy vào DB qua API (shared cho mọi tool)
- Worker lấy proxy ngẫu nhiên từ danh sách trước mỗi phiên
- Nếu proxy lỗi → fallback về IP VPS, ghi nhận fail_count
- Proxy có fail_count cao sẽ tự động bị deactivate
- Hỗ trợ: HTTP, HTTPS, SOCKS5

### 5.4. Tech Stack

```
API Server:        NestJS + TypeScript (tích hợp codebase hiện tại)
Worker Engine:     NestJS Microservice + Puppeteer + puppeteer-extra + stealth plugin
Database:          MySQL + TypeORM (giữ nguyên)
Queue:             BullMQ (Redis)
VPN:               WireGuard (kết nối Workers ↔ Redis)
Auth:              JWT (existing) + WireGuard VPN + Redis password (workers)
Process Manager:   PM2
OS:                Ubuntu (VPS)
```

---

## 6. Worker Engine

Worker là NestJS microservice chạy trên VPS riêng, kết nối BullMQ qua VPN.

### 6.1. Quy trình xử lý Job

```
BullMQ Queue ("seo-traffic")
        │
        ▼
┌─ Worker Process ──────────────────────────────────┐
│  1. Nhận job (job.data = session config)           │
│  2. Lấy proxy từ Redis (random active proxy)       │
│  3. Tạo browser context:                           │
│     - Random fingerprint (UA, screen, timezone)    │
│     - Set proxy                                    │
│     - Stealth plugin                               │
│  4. Chọn flow theo traffic_type:                   │
│     ├─ GOOGLE_SEARCH → googleSearchFlow()          │
│     ├─ DIRECT → directFlow()                       │
│     └─ SOCIAL_REFER → socialReferFlow()            │
│  5. Thực hiện on-page behavior:                    │
│     - Scroll, wait, click internal links           │
│  6. Thu thập kết quả (timing, pages, position...)  │
│  7. Đóng browser, cleanup                          │
│  8. Return result → BullMQ completed/failed        │
└────────────────────────────────────────────────────┘
        │
        ▼
API Server (QueueEvents listener):
  - Parse job.returnvalue
  - Update seo_sessions record
  - Success → giữ credit
  - Fail (sau hết retry) → hoàn credit về wallet
  - Update seo_campaigns counters
  - All sessions done → campaign status = COMPLETED
```

### 6.2. Kết quả trả về (Job Return Value)

Worker return data qua BullMQ returnvalue (không gọi HTTP):

```
{
  success: boolean,
  startTime: timestamp,
  endTime: timestamp,
  totalDuration: number (seconds),
  deviceUa: string,
  browserVersion: string,
  ipUsed: string,
  googlePageFound: number | null,
  googlePositionFound: number | null,
  fallbackToDirect: boolean,
  referrerUsed: string | null,
  pagesVisited: number,
  errorMessage: string | null
}
```

### 6.3. Anti-Detection (Browser Fingerprint)

Mỗi session tạo 1 profile ngẫu nhiên:

| Thuộc tính | Cách random |
|---|---|
| User-Agent | Pool UA thật (Chrome 120-130, Win/Mac/Linux) |
| Screen | Random resolution (1920x1080, 1366x768, 1440x900...) |
| Timezone | Match country của proxy |
| Language | Match country (VN→vi-VN, US→en-US) |
| Platform | Match UA (Win→Win32, Mac→MacIntel) |
| WebGL renderer | Pool GPU thật |
| Device memory | 4/8/16 GB random |

### 6.4. Random Delay Strategy

Dùng **gaussian distribution** (không uniform) để giống hành vi người thật:

| Hành động | Delay |
|---|---|
| Typing | 80-200ms giữa mỗi ký tự |
| Click | 200-500ms trước khi click |
| Scroll | Random speed + random pause giữa scrolls |
| Page wait | Thời gian config ± 20% (VD: 60s → 48-72s) |
| Between actions | 1-3s random pause |

### 6.5. Retry Strategy

BullMQ built-in retry: **1 lần chạy + 2 lần retry = tối đa 3 attempts**.
Mỗi retry **đổi proxy + fingerprint mới**.

```
BullMQ Job Config:
{
  attempts: 3,
  backoff: { type: 'fixed', delay: 5000 }
}
```

| Lỗi | Xử lý | Retry? |
|---|---|---|
| Proxy fail | Fallback IP VPS, tiếp tục session | Không retry |
| CAPTCHA | Dừng, throw error | Retry (proxy + fingerprint mới) |
| Page timeout 30s | Throw error | Retry (proxy mới) |
| Domain not found (Google) | Fallback Direct, `fallback_to_direct=true` | Không retry, tính thành công |
| Browser crash | BullMQ stalled detection | Auto re-queue |
| Network error | Throw error | Retry (proxy mới) |

### 6.6. Heartbeat & Monitoring

Worker gửi heartbeat qua Redis (đã kết nối sẵn cho BullMQ):

```
Worker (mỗi 30s):  SET worker:{id}:heartbeat "online" EX 60

API (cron mỗi 1-2 phút):
  - Scan workers trong MySQL
  - Check Redis key worker:{id}:heartbeat
  - Có → UPDATE status='online', last_heartbeat=NOW()
  - Không → UPDATE status='offline'
```

- **Redis**: Trạng thái realtime (tạm thời, TTL 60s)
- **MySQL**: Lưu trữ lâu dài, hiển thị cho admin qua API

### 6.7. Worker Lifecycle

```
Start → Connect Redis → Register (SET heartbeat) → Start heartbeat timer
  │
  ▼
Main Loop: BullMQ.process(concurrency) → nhận job → xử lý → return
  │
  ▼ (SIGTERM/SIGINT)
Graceful Shutdown:
  → Stop nhận job mới
  → Đợi job đang chạy hoàn tất (timeout 60s)
  → Remove heartbeat key
  → Exit
```

### 6.8. Yêu cầu Worker

- NestJS microservice, chỉ chạy BullMQ consumer + Puppeteer
- Cấu hình qua environment variables:
  - `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`: Redis connection (qua VPN)
  - `WORKER_ID`: Unique worker identifier
  - `WORKER_CONCURRENCY`: Số threads (3-5, tuỳ VPS)
- Proxy credentials (username/password) được gửi kèm job data từ API Server, không cần cấu hình trên worker
- Worker **không kết nối MySQL**, chỉ dùng Redis
- Log hoạt động local (PM2 logs)
- Auto-reconnect BullMQ built-in nếu mất kết nối Redis

---

## 7. Database Schema

### 7.1. Thiết kế Extensible

DB được thiết kế theo mô hình: **Shared infrastructure + Tool-specific tables**.

```
┌─────────────────────────────────────────────────────┐
│  SHARED TABLES (dùng chung cho mọi tool)            │
│  ┌─────────┐ ┌──────────────┐ ┌─────────┐          │
│  │  tools  │ │ tool_pricing │ │ proxies │          │
│  └─────────┘ └──────────────┘ └─────────┘          │
│  ┌─────────┐ ┌──────────────────┐                   │
│  │ workers │ │ wallet (existing)│                   │
│  └─────────┘ └──────────────────┘                   │
└─────────────────────────────────────────────────────┘

┌──────────────────────┐  ┌──────────────────────┐
│  SEO Traffic Tool     │  │  Future Tool X        │
│  ┌────────────────┐  │  │  ┌────────────────┐  │
│  │ seo_campaigns  │  │  │  │ x_campaigns    │  │
│  │ seo_sessions   │  │  │  │ x_results      │  │
│  └────────────────┘  │  │  └────────────────┘  │
└──────────────────────┘  └──────────────────────┘
```

### 7.2. Shared Tables

**`tools`** — Registry các tool trong hệ thống
- id, name, slug (unique), description, is_active
- created_at, updated_at
- VD: `{ slug: "seo-traffic", name: "SEO Traffic Simulation" }`

**`tool_pricing`** — Pricing per tool per variant
- id, tool_id (FK → tools), variant (string), base_price (decimal), unit_price (decimal), is_active
- created_at, updated_at
- VD: `{ tool_id: 1, variant: "google_search", base_price: 500, unit_price: 100 }`
- VD: `{ tool_id: 1, variant: "direct", base_price: 300, unit_price: 50 }`
- VD: `{ tool_id: 1, variant: "social_refer", base_price: 400, unit_price: 80 }`

**`proxies`** — Danh sách proxy (shared, không prefix tool)
- id, host, port, username, password, protocol (http/https/socks5)
- country, type (residential/datacenter)
- status (active/inactive), fail_count, last_used_at
- created_at, updated_at

**`workers`** — Worker registration (shared, có thể chạy nhiều tool)
- id, name, vps_ip
- status (online/offline/busy)
- max_threads, current_threads, last_heartbeat
- created_at, updated_at
- Bảo mật qua WireGuard VPN + Redis password
- Proxy credentials gửi kèm job data (bảo mật bởi VPN + Redis password)

### 7.3. Tool-specific Tables (SEO Traffic)

**`seo_campaigns`** — Cấu hình campaign
- id, user_id (FK → users), tool_id (FK → tools)
- keyword, domain, traffic_type (enum: DIRECT/SOCIAL_REFER/GOOGLE_SEARCH)
- referrer_source (nullable, chỉ dùng cho SOCIAL_REFER)
- total_sessions, internal_clicks, time_on_landing, time_on_subpage
- device_type (enum: DESKTOP/MOBILE)
- status (enum: PENDING/RUNNING/COMPLETED/PAUSED/CANCELLED)
- total_cost, completed_sessions, failed_sessions
- created_at, updated_at

**`seo_sessions`** — Kết quả từng phiên
- id, campaign_id (FK → seo_campaigns), worker_id (FK → workers), proxy_id (FK → proxies)
- status (enum: QUEUED/RUNNING/COMPLETED/FAILED)
- start_time, end_time, total_duration
- device_ua, browser_version, ip_used
- google_page_found, google_position_found (nullable, chỉ Google Search)
- fallback_to_direct (boolean, default false — true khi Google Search không tìm thấy, chuyển sang Direct)
- referrer_used (nullable, chỉ Social Referral)
- pages_visited, error_message, cost
- created_at, updated_at

### 7.4. Tích hợp bảng hiện tại

- **wallet** (existing): Credit balance, transaction history
- **user** (existing): Liên kết user_id với campaigns

---

## 8. API Endpoints (MVP)

### Tools (Admin)
- `GET /tools` — Danh sách tools
- `PATCH /tools/:id` — Bật/tắt tool

### Pricing (Admin)
- `GET /tools/:toolId/pricing` — Xem pricing config cho tool
- `POST /tools/:toolId/pricing` — Tạo pricing variant mới
- `PATCH /tools/:toolId/pricing/:id` — Cập nhật giá
- `DELETE /tools/:toolId/pricing/:id` — Xóa pricing variant

### Campaign
- `POST /seo/campaigns` — Tạo campaign mới
- `GET /seo/campaigns` — Danh sách campaigns (filter by user, status, traffic_type)
- `GET /seo/campaigns/:id` — Chi tiết campaign + sessions
- `PATCH /seo/campaigns/:id/pause` — Tạm dừng campaign
- `PATCH /seo/campaigns/:id/resume` — Tiếp tục campaign
- `DELETE /seo/campaigns/:id` — Hủy campaign (hoàn credit sessions chưa chạy)

### Proxy (Admin, shared)
- `POST /proxies` — Thêm proxy
- `POST /proxies/bulk` — Import nhiều proxy
- `GET /proxies` — Danh sách proxy
- `PATCH /proxies/:id` — Cập nhật proxy
- `DELETE /proxies/:id` — Xóa proxy

### Worker Monitoring (Admin, shared)
- `GET /workers` — Danh sách workers + status
- `GET /workers/:id/sessions` — Sessions đang chạy trên worker

### Credit (Admin)
- `POST /credits/topup` — Nạp credit cho user

---

## 9. Xử lý ngoại lệ

| Tình huống | Xử lý |
|---|---|
| **Không tìm thấy domain sau 3 trang Google** | Fallback sang Direct (truy cập trực tiếp URL). Giá vẫn tính GOOGLE_SEARCH. Ghi `fallback_to_direct=true` trong session |
| **Proxy kết nối lỗi** | Fallback về IP VPS. Tăng fail_count proxy. Ghi nhận trong log |
| **Gặp CAPTCHA** | Đánh dấu session thất bại. Retry với proxy/fingerprint khác (tối đa 2 lần) |
| **Website không load được** | Timeout 30 giây. Retry tối đa 2 lần. Fail → hoàn credit |
| **Worker mất kết nối Redis** | Auto-reconnect BullMQ built-in. Stalled jobs tự động re-queue |
| **Wallet không đủ credit** | Reject tạo campaign. Thông báo user nạp thêm |
| **Worker crash giữa session** | BullMQ stalled job detection → re-queue job cho worker khác |

---

## 10. NestJS Modules (MVP)

### Shared Modules (dùng chung)

| Module | Mô tả |
|---|---|
| `tool` | Tool registry CRUD |
| `tool-pricing` | Pricing per tool per variant |
| `proxy` | Proxy CRUD, rotation logic (shared) |
| `worker` | Worker registration, heartbeat, monitoring (shared) |

### SEO Traffic Modules

| Module | Mô tả |
|---|---|
| `seo-campaign` | Campaign CRUD, cost calculation, queue dispatch |
| `seo-session` | Session result tracking, reporting |
| `seo-queue` | BullMQ producer, job management |

### Worker Microservice (app riêng)
- BullMQ consumer
- Puppeteer + Stealth browser automation
- Google Search / Direct / Social Referral flows
- On-page behavior simulation (scroll, click, wait)

---

## 11. Ưu tiên phát triển

### Phase 1 - MVP

- [ ] Database migrations (shared tables: tools, tool_pricing, proxies, workers)
- [ ] Database migrations (SEO tables: seo_campaigns, seo_sessions)
- [ ] Shared modules: tool, tool-pricing, proxy, worker
- [ ] SEO modules: seo-campaign, seo-session, seo-queue
- [ ] Credit system (pre-pay + refund on fail, tích hợp wallet existing)
- [ ] Worker microservice với Puppeteer + Stealth
- [ ] 3 traffic flows: Google Search, Direct, Social Referral
- [ ] On-page behavior (scroll, click internal links, wait)
- [ ] WireGuard VPN setup giữa VPS
- [ ] Worker health monitoring (heartbeat)
- [ ] Admin proxy management
- [ ] Admin pricing management (per traffic type)
- [ ] Swagger API documentation

### Phase 2

- [ ] CMS Dashboard (Next.js frontend)
- [ ] Task scheduling (cron, dàn đều traffic theo giờ)
- [ ] Advanced analytics & reporting
- [ ] Bulk campaign creation
- [ ] Thêm tool mới vào hệ thống (tận dụng shared infrastructure)

### Phase 3

- [ ] Multi-language support
- [ ] Auto-scaling workers
- [ ] CAPTCHA solving integration
- [ ] Campaign templates
- [ ] Webhook notifications
