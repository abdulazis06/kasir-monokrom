# Rancangan UI/UX, Liquid Glass & Micro-Animations
## Monokrom Coffee Space

---

## 1. Strategi Dual-UI (2 Stakeholder, 2 Pengalaman Berbeda)

| Aspek | UI Kasir (`/pos`) | UI Owner (`/owner/dashboard`) |
| :--- | :--- | :--- |
| **Tujuan** | Fokus kecepatan input order, minim salah klik, nyaman di mata seharian | Eksplorasi data bisnis yang megah, informatif, dan elegan |
| **Tema Dasar** | **Light Clean + Curved Dark Sidebar + Liquid Glass Floating Controls** | **Dark Liquid Glass Command Center** (Frosted dark cards di atas kanvas monokrom bergradien halus) |
| **Referensi Visual** | Sidebar melengkung modern + layout POS kafe 2-kolom dengan kartu menu & panel *Bills* | Bento dashboard gelap modern dengan kartu kaca transparan, pill navigasi atas, grafik & donut chart |

---

## 2. Spesifikasi Gaya "Liquid Glass" (Glassmorphism Modern)

Elemen kunci yang diterapkan secara konsisten:
1. **Surface Kaca Cair:**
   - Light mode (Kasir floating pill/modal): `bg-white/70 backdrop-blur-xl border border-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.06)]`
   - Dark mode (Owner dashboard cards): `bg-white/[0.06] backdrop-blur-2xl border border-white/[0.12] shadow-[0_12px_40px_rgba(0,0,0,0.45)]`
2. **Specular Edge & Inner Glow:** Garis batas tipis 1px dengan gradien putih samar di sisi atas/kiri kartu untuk memberi efek pantulan cahaya kaca asli.
3. **Depth Layering:** Latar belakang dashboard Owner menggunakan *ambient monochrome mesh* halus (abu-abu arang -> hitam pekat -> kilau perak tipis) sehingga efek `backdrop-blur` pada kartu kaca terlihat hidup.

---

## 3. Katalog Micro-Animations (Detail Kecil yang Terasa Hidup)

1. **Curved Active Notch / Sliding Glass Pill:** Indikator aktif di sidebar Kasir & top-bar Owner berpindah mulus mengikuti tab yang diklik (*spring physics*).
2. **Tactile Menu Cards:** Saat kartu menu diklik, terjadi efek tekan ringan (`scale: 0.96`), kilau cahaya (*light sweep*) melintas cepat di permukaan kartu, dan item meluncur masuk ke panel *Bills*.
3. **Floating Cart Counter & Total:** Setiap ada perubahan qty, angka `Grand Total` dan badge jumlah item memantul halus (*spring bounce*).
4. **Stand Number Input Focus:** Kolom input **Nomor Stand (`#23`)** di panel kanan memiliki ring fokus bercahaya dan animasi getar ringan (*shake*) jika kasir lupa mengisi nomor stand saat klik Bayar.
5. **Interactive Chart Hover (Owner):** Batang grafik *Revenue Flow* membesar halus saat disentuh kursor dan memunculkan tooltip *Liquid Glass* yang mengikuti posisi pointer.
6. **Thermal Receipt Slide-Out:** Saat transaksi selesai, preview struk muncul dengan animasi kertas keluar dari slot printer.

---

## 4. Wireframe Layout Utama

### A. Layar Kasir (`/pos`)
```text
+-------------------------------------------------------------------------+
| [M]  |  Choose Category           [🔍 Cari menu...]    [All][Minum][Makan] |
|      |-------------------------------------------------|----------------|
| [POS]|  (All) (Matcha) (Choco) (Kopsu) (Pancong) ...   | [Karyawan:Brian]
| [His]|-------------------------------------------------| Bills #00092   |
| [Shf]|  +------------+  +------------+  +------------+ |----------------|
|      |  | Matcha OG  |  | Kue Balok  |  | Indomie    | | No. Stand: [23]|
|      |  |            |  | [2|3|4pcs] |  | [Kuah|Grg] | | [Dine In | TA] |
|      |  | Rp 19.000  |  | Rp 8.000+  |  | Rp 10.000+ | |----------------|
|      |  +------------+  +------------+  +------------+ | 1x Kue Balok 3 |
|      |  +------------+  +------------+  +------------+ |   taro, cklt   |
|      |  | Katsu Matah|  | Kopsu Aren |  | Lychee Tea | |        Rp12.000|
|      |  | + telor    |  |            |  |            | | 2x Lychee Tea  |
|      |  | Rp 23.000  |  | Rp 19.000  |  | Rp 12.000  | |        Rp24.000|
|      |  +------------+  +------------+  +------------+ |----------------|
|      |                                                 | Item:2 | Qty:3 |
|      |  (Area menu scrollable halus)                   | Total Rp36.000 |
|      |                                                 | [Cash] [QRIS]  |
| [Out]|                                                 | [ BAYAR & CETAK]
+-------------------------------------------------------------------------+
```

#### Modal Pembayaran Cash (Anti Human-Error)
```text
+-----------------------------------------------+
|  PEMBAYARAN — STAND #23 (Dine In)       [ X ] |
|-----------------------------------------------|
|  Metode:  [ ● CASH ]      [   QRIS   ]        |
|                                               |
|  Total Tagihan :              Rp 36.000       |
|                                               |
|  Uang Diterima Customer:                      |
|  [ Rp 50.000________________________ ]        |
|                                               |
|  Nominal Cepat:                               |
|  [Uang Pas] [10k] [20k] [50k] [100k] [150k]   |
|-----------------------------------------------|
|  KEMBALIAN :                  Rp 14.000       |
|  (Angka besar & jelas — otomatis terhitung)   |
|-----------------------------------------------|
|            [ KONFIRMASI & CETAK ]             |
+-----------------------------------------------+
```

### B. Layar Owner (`/owner/dashboard`) — *Full Visual Analytics (Liquid Glass)*
```text
+-------------------------------------------------------------------------+
| [M] Monokrom    ( Dashboard | Transaksi | Menu | Shift | Kasir )  [🔔 👤]
|-------------------------------------------------------------------------+
|  Owner Command Dashboard                  [Hari Ini|7H|30H] [Export CSV]|
|                                                                         |
|  +-----------------+ +-------------+ +-------------+ +---------------+  |
|  | Total Omzet     | | Transaksi   | | Avg Order   | | Item Terjual  |  |
|  | Rp 4.850.000    | | 142 Order   | | Rp 34.150   | | 268 pcs/cup   |  |
|  | ~~~ +18.4%      | | ~~~ +12%    | | ~~~ +4.2%   | | Dine-In 74%   |  |
|  +-----------------+ +-------------+ +-------------+ +---------------+  |
|  +---------------------------------+ +---------------+ +-------------+  |
|  | Revenue Flow (Bar/Area Chart)   | | Cash vs QRIS  | | Minum/Makan |  |
|  |   █   █       █   █   █         | |   ╭───╮       | |   ╭───╮     |  |
|  |   █ █ █   █   █ █ █ █ █         | |   │62%│ QRIS  | |   │64%│ Minum|
|  |  10  14  18  20  22  23         | |   ╰───╯ 38% C | |   ╰───╯ 36% |  |
|  +---------------------------------+ +---------------+ +-------------+  |
|  +------------------------+ +----------------------+ +---------------+  |
|  | Peak Hours Traffic     | | Top Menu (Progress)  | | Live Shift    |  |
|  | ▁▂▃▅▇█▇▄ (Area Chart)  | | 1. Kopsu Aren   ████ | | Brian (OPEN)  |  |
|  | Jam paling ramai: 21.00| | 2. Katsu Matah  ███  | | Cash: +1.8jt  |  |
|  | Dine-In [███████░] 74% | | 3. Kue Balok 3  ██   | | QRIS: +3.0jt  |  |
|  +------------------------+ +----------------------+ +---------------+  |
|  +-------------------------------------------------------------------+  |
|  | Recent Transactions  |  05/12/26/00092 | Stand 23 | QRIS | PAID   |  |
|  +-------------------------------------------------------------------+  |
+-------------------------------------------------------------------------+
```
