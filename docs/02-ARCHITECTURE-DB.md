# Rancangan Sistem, Tech Stack & Database
## Monokrom Coffee Space — Web POS & Owner Dashboard

---

## 1. Rekomendasi Tech Stack

- **Framework:** Next.js (App Router) + TypeScript
- **Styling:** Tailwind CSS (custom Liquid Glass utilities: `backdrop-blur`, specular border, gradient sheen)
- **Animasi & Micro-interactions:** **Framer Motion** (`layoutId` shared pill animations, spring transitions, animated counters) + `lucide-react`
- **State Management:** Zustand (untuk state keranjang kasir & pilihan nomor stand instan)
- **Charts (Owner Dashboard):** Recharts / Chart.js dengan custom glass tooltip
- **Database & ORM:** SQLite (lokal/development) atau PostgreSQL (produksi) + **Prisma ORM**
- **Auth:** JWT HTTP-only Cookie (`jose` + `bcryptjs`) — 2 Role: `CASHIER` & `OWNER`

---

## 2. Struktur Folder Aplikasi

```text
kasir-monokrom/
├── prisma/
│   ├── schema.prisma          # Skema tabel database
│   └── seed.ts                # Seeder 59+ menu Monokrom & 2 akun default (Owner & Kasir)
├── src/
│   ├── app/
│   │   ├── login/             # Halaman login
│   │   ├── pos/               # Workspace Kasir (Light Clean + Liquid Glass)
│   │   ├── owner/             # Workspace Owner (Dark Liquid Glass Command Center)
│   │   │   ├── dashboard/     # KPI, Revenue Flow, Sales Split, Top Menu
│   │   │   ├── transactions/  # Riwayat, detail struk, void transaksi
│   │   │   ├── menu/          # CRUD menu, varian & toggle stok
│   │   │   ├── shifts/        # Rekap shift kasir & selisih kas
│   │   │   └── users/         # Kelola akun Kasir
│   │   └── api/               # REST API endpoints
│   ├── components/
│   │   ├── pos/               # CurvedSidebar, CategoryStrip, MenuGrid, BillsPanel, VariantModal, PaymentModal, ThermalReceipts
│   │   ├── owner/             # GlassNavPill, RevenueChart, SplitDonut, BentoKpiCard, ShiftMonitor
│   │   └── ui/                # GlassCard, MotionButton, AnimatedCounter, Modal
│   ├── lib/
│   │   ├── prisma.ts
│   │   ├── auth.ts
│   │   └── format.ts          # Format Rupiah & kode transaksi DD/MM/YY/00001
│   └── store/
│       └── cartStore.ts       # State keranjang, standNumber, orderType
└── docs/                      # PRD, rancangan DB, UI/UX, menu-seed.json
```

---

## 3. Perancangan Database (ERD)

```mermaid
erDiagram
    USERS ||--o{ SHIFTS : opens
    USERS ||--o{ ORDERS : processes
    CATEGORIES ||--o{ MENU_ITEMS : contains
    MENU_ITEMS ||--o{ MENU_VARIANTS : has
    SHIFTS ||--o{ ORDERS : groups
    ORDERS ||--|{ ORDER_ITEMS : contains
    MENU_ITEMS ||--o{ ORDER_ITEMS : references

    USERS {
        int id PK
        string name "Contoh: Brian"
        string username UK
        string password_hash
        enum role "OWNER | CASHIER"
        boolean is_active
        datetime created_at
    }

    SHIFTS {
        int id PK
        int user_id FK
        int opening_cash
        int closing_cash
        int expected_cash
        enum status "OPEN | CLOSED"
        datetime opened_at
        datetime closed_at
    }

    CATEGORIES {
        int id PK
        string name
        string slug UK
        enum type "BEVERAGE | FOOD"
        int sort_order
    }

    MENU_ITEMS {
        int id PK
        int category_id FK
        string name
        string description
        int base_price
        boolean has_variants
        boolean is_available
        boolean is_archived
        datetime created_at
    }

    MENU_VARIANTS {
        int id PK
        int menu_item_id FK
        string group_name "Paket | Rasa | Tipe | Suhu | Add-on"
        string option_name "2 pcs | 3 pcs | 4 pcs | Taro | Kuah | Extra Telor"
        int price_delta
        boolean is_price_override
    }

    ORDERS {
        int id PK
        string receipt_code UK "Format: DD/MM/YY/00001"
        int user_id FK
        int shift_id FK
        string stand_number "Nomor stand plastik: 11, 23, dst"
        enum order_type "DINE_IN | TAKEAWAY"
        enum status "PAID | VOID"
        enum payment_method "CASH | QRIS"
        int total_items
        int total_qty
        int subtotal
        int discount_amount
        int grand_total
        int cash_received
        int change_amount
        int reprint_count
        string void_reason
        datetime created_at
    }

    ORDER_ITEMS {
        int id PK
        int order_id FK
        int menu_item_id FK
        string item_name_snapshot
        string category_type_snapshot "BEVERAGE | FOOD (untuk analitik Owner)"
        string selected_variants_json
        string notes "Contoh: taro, cklt"
        int unit_price
        int quantity
        int line_total
    }
```

### Catatan Desain Database Penting
1. **`stand_number` tanpa nama customer:** Sesuai alur kasir Monokrom, kasir cukup mengetik angka nomor stand plastik (misal `11` atau `23`).
2. **`category_type_snapshot` di `ORDER_ITEMS`:** Memastikan analitik Owner (proporsi penjualan Minuman vs Makanan) tetap akurat meskipun di masa depan kategori suatu menu diubah, sementara cetakan Tiket Dapur & Barista tetap menampilkan seluruh item secara gabungan dalam satu format yang sama.
3. **`reprint_count`:** Menentukan apakah pada Struk Customer perlu mencetak penanda **`Cetak Ulang`**.

---

## 4. Spesifikasi API Endpoints

| Method | Endpoint | Deskripsi | Role |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Autentikasi & redirect sesuai role | Publik |
| `POST` | `/api/auth/logout` | Hapus session cookie | All Auth |
| `GET` | `/api/shifts/current` | Ambil status shift aktif kasir | Cashier |
| `POST` | `/api/shifts/open` | Buka shift dengan modal awal | Cashier |
| `POST` | `/api/shifts/close` | Tutup shift & hitung selisih kas | Cashier |
| `GET` | `/api/menu` | Ambil kategori, item, dan varian | All Auth |
| `POST` | `/api/menu` | Tambah menu baru | Owner |
| `PATCH` | `/api/menu/[id]` | Edit menu, harga, atau toggle `is_available` | Owner |
| `DELETE` | `/api/menu/[id]` | Soft-delete / arsipkan menu | Owner |
| `GET` | `/api/orders` | List transaksi (Kasir: shift aktif; Owner: semua) | All Auth |
| `POST` | `/api/orders` | Simpan transaksi lunas + generate `receipt_code` | Cashier |
| `PATCH` | `/api/orders/[id]/reprint` | Tambah `reprint_count` & kembalikan data struk | Cashier, Owner |
| `PATCH` | `/api/orders/[id]/void` | Batalkan transaksi (`VOID`) + wajib alasan | Owner |
| `GET` | `/api/owner/analytics` | Data lengkap Owner: KPI sparklines, Revenue Flow, Donut Cash/QRIS & Minuman/Makanan, Dine-In/TA, Peak Hours, Top Menu | Owner |
| `GET` | `/api/owner/export` | Download laporan CSV | Owner |
