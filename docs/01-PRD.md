# Product Requirements Document (PRD)
## **Monokrom Coffee Space — Web POS & Owner Analytics System**

> **Lokasi Outlet:** Monokrom Coffee Space — Jl. Perwira No. 7, Kec. Cilacap Tengah, Kab. Cilacap, Jawa Tengah 53223  
> **Versi Dokumen:** 2.0 (Final Scope & Analisis Sistem)  
> **Status:** Perencanaan (Belum Eksekusi Kode)

---

## 1. Ringkasan Konsep & Alur Nyata di Kafe

Sistem ini dirancang khusus menyesuaikan alur operasional asli di **Monokrom Coffee Space**:

1. **Customer** melihat buku/kertas menu fisik lalu menyebutkan pesanannya ke **Kasir**.
2. **Kasir** menginput pesanan di web POS, memilih tipe (**Dine In** / **Takeaway**), dan **menginput Nomor Stand Pesanan fisik** (plastik nomor meja, misal `11` atau `23`) — **tanpa mengetik nama customer**.
3. Setelah pembayaran (**Cash / QRIS**), sistem mencetak **2 jenis cetakan**:
   - **Struk Customer** (lengkap dengan logo Monokrom, alamat, nomor stand, item, harga, subtotal, grand total, bayar, kembali, dan IG outlet).
   - **Tiket Dapur & Barista (Format Gabungan Identik)** — satu format tiket tanpa harga yang memuat **seluruh item makanan dan minuman** dalam pesanan tersebut, menonjolkan **Nomor Stand besar**, nama kasir, waktu, dan Dine In/Takeaway. Format ini bisa dicetak rangkap untuk Dapur dan Barista sehingga kedua bagian sama-sama tahu apakah pelanggan nomor stand tersebut memesan makanan dan minuman sekaligus.
4. **Owner** memiliki tampilan terpisah berupa **Dashboard Analitik Liquid Glass** yang informatif, lengkap, dan interaktif untuk memantau omzet, performa menu, shift kasir, serta mengelola menu.

---

## 2. Stakeholder Sistem (Hanya 2 Role)

| Stakeholder | Fokus Utama | Tampilan UI & Informasi yang Dilihat |
| :--- | :--- | :--- |
| **1. Kasir (`CASHIER`)** | Kecepatan input order & cetak struk | **POS Workspace (Light Clean + Liquid Glass Accents):** Grid menu per kategori, input Nomor Stand Pesanan, pilih Dine In / Takeaway, modal varian cepat, keranjang (*Bills*), pembayaran, cetak Struk Customer + Tiket Barista/Dapur, Riwayat Cetak Ulang, Buka/Tutup Shift. *Tidak bisa lihat total omzet bisnis bulanan / edit harga.* |
| **2. Owner (`OWNER`)** | Kontrol bisnis, omzet & analitik | **Owner Command Dashboard (Dark Liquid Glass + Translucent Bento Cards):** Dashboard analitik visual lengkap (KPI sparkline, bar/area chart Revenue Flow, donut/pie chart Cash vs QRIS, Minuman vs Makanan, Dine-In vs Takeaway, heatmap jam sibuk, leaderboard top menu, monitoring shift kasir), manajemen CRUD menu & harga, void transaksi, ekspor laporan. |

---

## 3. Kebutuhan Fungsional & Aturan Bisnis

### 3.1 Operasional Kasir (`CASHIER`)
- **FR-01 Buka & Tutup Shift:** Kasir wajib input modal awal laci saat mulai shift, dan input kas fisik akhir saat tutup shift (sistem otomatis menghitung selisih).
- **FR-02 Input Nomor Stand Pesanan:** Wajib mengisi angka/kode stand plastik (`order_number`, misal `11`, `23`) sebelum checkout. Tidak ada kolom nama customer.
- **FR-03 Tipe Pesanan:** Toggle 1-klik **Dine In** atau **Takeaway**.
- **FR-04 Katalog Menu & Varian Cerdas:**
  - Filter cepat `Semua` / `Minuman` / `Makanan`, tab kategori (16 kategori), dan pencarian instan.
  - Menu bervarian (contoh nyata dari struk):
    - *Kue Balok*: pilih paket (`2 pcs` Rp8.000 / `3 pcs` Rp12.000 / `4 pcs` Rp15.000) + pilih rasa (`Coklat`, `Tiramisu`, `Durian`, `Red Velvet`, `Taro`, `Matcha`) -> tampil di tiket sebagai `kue balok isi 3` + catatan `taro, cklt`.
    - *Indomie*: pilih `Kuah` / `Goreng` + opsi `Extra Telor (+3K)`.
    - *Minuman*: opsi `Ice` / `Hot` & catatan singkat (`less sugar`, `less ice`, dll).
- **FR-05 Pembayaran (Cash & QRIS) & Kode Transaksi:**
  - Format kode transaksi otomatis harian: `DD/MM/YY/00001` (contoh asli: `05/12/26/00092`).
  - Metode bayar hanya **2 opsi**:
    1. **Cash (Tunai):** Tersedia tombol preset nominal cepat **`10k`**, **`20k`**, **`50k`**, **`100k`**, **`150k`** (plus tombol **Uang Pas**) serta **input nominal manual** uang yang diterima dari customer. Sistem otomatis menghitung & menampilkan **Kembalian** secara besar dan real-time (serta mencegah transaksi diproses jika uang kurang) untuk menghindari *human error*.
    2. **QRIS:** Menampilkan kode QRIS Monokrom Coffee Space + total tagihan, dengan tombol konfirmasi pembayaran diterima.
- **FR-06 Multi-Cetak Struk Thermal (58mm/80mm) & Cetak Ulang:**
  - **Struk Customer:** Header logo *Monokrom Coffee Space* + alamat Jl. Perwira No. 7 Cilacap, kode transaksi, `Pelanggan : <Nomor Stand>`, waktu, `Karyawan : <Nama Kasir>`, label `Cetak Ulang` (jika reprint), `Dine In / Takeaway`, rincian item + harga, `Jumlah Item`, `Jumlah Kuantitas`, `Subtotal`, `Total`, `Grand Total`, `Tunai`, `Kembali`, footer terima kasih & Instagram.
  - **Tiket Dapur & Barista (Identik / Gabungan):** Format struk Dapur dan Barista disamakan (memuat seluruh item makanan & minuman dalam satu pesanan, tanpa harga) agar kedua divisi sama-sama mengetahui kelengkapan pesanan pada nomor stand tersebut (bisa dicetak rangkap 2x untuk Dapur & Barista). Menampilkan kode transaksi, **Nomor Stand besar di tengah**, nama kasir, jam, Dine In/Takeaway, serta daftar `QTY PCS x Nama Menu` + catatan rasa/varian.
- **FR-07 Riwayat & Cetak Ulang (Shift Aktif):** Kasir dapat melihat daftar transaksi pada shift-nya dan melakukan **Cetak Ulang** struk customer atau tiket dapur/barista.

### 3.2 Manajemen & Analitik Owner (`OWNER`)
- **FR-08 Executive Liquid Glass Dashboard (Kaya Visual & Diagram):**
  - **KPI Bento Cards (dengan Sparkline & Animated Counter):** Omzet Kotor/Bersih, Total Transaksi, Rata-rata Order (*AOV*), Total Item Terjual (Cup & Porsi), dan % pertumbuhan vs periode sebelumnya.
  - **Diagram Batang / Area (*Revenue Flow*):** Tren omzet & jumlah transaksi per jam (harian) maupun per hari/minggu/bulan dengan tooltip interaktif.
  - **Diagram Lingkaran / Donut (*Payment Method Split*):** Proporsi transaksi & nominal **Cash vs QRIS**.
  - **Diagram Lingkaran / Donut (*Division & Category Split*):** Proporsi penjualan **Minuman (Barista) vs Makanan (Dapur)** serta rincian kontribusi per kategori menu (Kopsu Gang, Matcha Club, Rice Bowl, Kue Balok, dll).
  - **Diagram Perbandingan (*Order Type Split*):** Proporsi **Dine In vs Takeaway**.
  - **Grafik Jam Sibuk (*Peak Hours Traffic*):** Visualisasi jam paling ramai untuk membantu Owner atur jadwal shift karyawan.
  - **Leaderboard Top & Slow Menu (Horizontal Progress Bars):** Peringkat menu terlaris (berdasarkan qty & omzet) dan daftar menu dengan penjualan terendah.
  - **Live Shift & Cash Variance Monitor:** Kartu status kasir aktif, rincian setoran Cash vs QRIS per shift, serta indikator selisih kas.
- **FR-09 Manajemen Menu & Stok:** CRUD kategori, item menu, harga, deskripsi, aturan varian, dan toggle cepat `Tersedia / Habis`.
- **FR-10 Audit & Void Transaksi:** Hanya Owner yang dapat melakukan **Void (Pembatalan)** transaksi yang sudah `PAID` (wajib mengisi alasan void untuk mencegah kecurangan).
- **FR-11 Manajemen Akun Kasir:** Tambah, nonaktifkan, atau reset password akun Kasir.
- **FR-12 Ekspor Laporan:** Download laporan penjualan harian/bulanan & rekap shift dalam format CSV/PDF.

---

## 4. Data Flow Diagram (DFD)

### 4.1 DFD Level 0 (Context Diagram)

```mermaid
flowchart LR
    C["Customer"] -->|"Sebut Pesanan & Pembayaran"| SYS(("Sistem POS\nMonokrom Coffee Space"))
    SYS -->|"Nomor Stand, Struk Customer & Kembalian"| C

    K["Kasir"] -->|"Login, Modal Shift, Input Menu, No. Stand, Bayar"| SYS
    SYS -->|"Tampilan POS, Preview & Cetak Struk/Tiket, Rekap Shift"| K

    DB_KITCHEN["Dapur & Barista"] <-->|"Tiket Pesanan Gabungan (No. Stand + Semua Item)"| SYS

    O["Owner"] -->|"Login, Kelola Menu/Harga, Void, Kelola Kasir"| SYS
    SYS -->|"Dashboard Analitik, Audit Transaksi & Laporan Penjualan"| O
```

### 4.2 DFD Level 1 (Aliran Proses Utama Sistem)

```mermaid
flowchart TD
    K["Kasir"]
    O["Owner"]
    DB_B["Dapur & Barista"]
    C["Customer"]

    P1(["1.0\nAutentikasi & Manajemen Shift"])
    P2(["2.0\nPemesanan & Checkout POS"])
    P3(["3.0\nGenerator Struk & Tiket Produksi"])
    P4(["4.0\nManajemen Menu & User"])
    P5(["5.0\nPelaporan & Analitik Owner"])

    D1[("D1: Users & Shifts")]
    D2[("D2: Categories & Menu")]
    D3[("D3: Orders & Order Items")]

    K -->|"Kredensial, Modal Awal/Akhir"| P1
    O -->|"Kredensial, Kelola Kasir"| P1
    P1 <--> D1

    D2 -->|"Daftar Menu & Varian"| P2
    D1 -->|"ID Kasir & Shift Aktif"| P2
    C -->|"Pesanan & Uang"| K
    K -->|"Item, Varian, No. Stand, Dine-In/TA, Bayar"| P2
    P2 -->|"Simpan Transaksi Lunas"| D3
    P2 -->|"Data Order Tervalidasi"| P3

    P3 -->|"Struk Pembayaran"| C
    P3 -->|"Tiket Pesanan Identik (Semua Item Tanpa Harga)"| DB_B

    O -->|"CRUD Menu, Toggle Stok, Harga"| P4
    P4 <--> D2
    O -->|"Void Order + Alasan"| P5
    D3 -->|"Data Transaksi"| P5
    D1 -->|"Data Shift"| P5
    D2 -->|"Data Produk"| P5
    P5 -->|"KPI, Grafik Revenue, Laporan CSV"| O
```

### 4.3 DFD Level 2 (Detail Proses 2.0 & 3.0 — Pemesanan s/d Cetak Tiket)

```mermaid
flowchart LR
    K["Kasir"] -->|"1. Pilih Menu & Varian"| P21(["2.1\nSusun Keranjang"])
    D2[("D2: Menu & Varian")] --> P21
    P21 -->|"2. Input No. Stand & Dine-In/TA"| P22(["2.2\nValidasi Order"])
    P22 -->|"3. Pilih Cash/QRIS & Nominal"| P23(["2.3\nProses Pembayaran"])
    P23 -->|"4. Generate No. Invoice DD/MM/YY/seq"| D3[("D3: Orders")]
    P23 --> P31(["3.1\nCetak Struk Customer"])
    P23 --> P32(["3.2\nCetak Tiket Dapur & Barista (Identik)"])
    P31 --> C["Customer (Struk Lengkap + Harga)"]
    P32 --> B["Barista (Semua Item Tanpa Harga)"]
    P32 --> M["Dapur (Semua Item Tanpa Harga)"]
```

---

## 5. Use Case Diagram & Spesifikasi Use Case

### 5.1 Use Case Diagram

```mermaid
flowchart LR
    Kasir(["👤 Kasir"])
    Owner(["👤 Owner"])

    subgraph Sistem ["Sistem Web POS Monokrom Coffee Space"]
        UC1["UC-01: Login & Logout"]
        UC2["UC-02: Buka & Tutup Shift Kasir"]
        UC3["UC-03: Input Pesanan & No. Stand"]
        UC4["UC-04: Proses Pembayaran (Cash / QRIS)"]
        UC5["UC-05: Cetak Struk Customer & Tiket Dapur/Barista"]
        UC6["UC-06: Cetak Ulang Struk (Reprint)"]
        UC7["UC-07: Lihat Dashboard Analitik Owner"]
        UC8["UC-08: Kelola Menu, Varian & Status Stok"]
        UC9["UC-09: Void / Batalkan Transaksi"]
        UC10["UC-10: Kelola Akun Kasir & Ekspor Laporan"]
    end

    Kasir --- UC1
    Kasir --- UC2
    Kasir --- UC3
    Kasir --- UC4
    Kasir --- UC5
    Kasir --- UC6

    Owner --- UC1
    Owner --- UC7
    Owner --- UC8
    Owner --- UC9
    Owner --- UC10
```

### 5.2 Tabel Skenario Use Case Inti

| ID | Use Case | Aktor | Alur Utama (Main Flow) | Kondisi Alternatif / Error |
| :--- | :--- | :--- | :--- | :--- |
| **UC-01** | Login | Kasir, Owner | Input username & password -> sistem validasi -> arahkan Kasir ke `/pos` dan Owner ke `/owner/dashboard`. | Password salah -> tampil pesan error & shake animation ringan. |
| **UC-02** | Buka/Tutup Shift | Kasir | Saat buka shift, input modal awal laci -> shift status `OPEN`. Saat tutup shift, hitung uang fisik -> sistem tampilkan selisih vs catatan transaksi tunai -> status `CLOSED`. | Kasir belum buka shift saat akses `/pos` -> muncul modal wajib buka shift. |
| **UC-03** | Input Pesanan & No. Stand | Kasir | Pilih menu (dan varian di modal jika ada) -> atur jumlah/catatan -> pilih `Dine In` / `Takeaway` -> masukkan **Nomor Stand** (misal `23`). | Nomor Stand kosong saat klik Bayar -> tombol terkunci / highlight merah pada input Nomor Stand. |
| **UC-04** | Pembayaran | Kasir | Klik `Bayar` -> pilih **Cash** atau **QRIS**. Jika **Cash**, klik preset nominal (`10k`, `20k`, `50k`, `100k`, `150k`, `Uang Pas`) atau ketik manual uang diterima -> lihat **Kembalian** otomatis -> konfirmasi bayar -> simpan dengan kode transaksi harian. | Uang Cash kurang dari Grand Total -> tampil warning "Uang kurang Rp..." & tombol konfirmasi terkunci. |
| **UC-05** | Cetak Struk & Tiket | Kasir | Setelah lunas, tampil 2 tab preview siap cetak: **Struk Customer** dan **Tiket Dapur & Barista** (isi identik memuat semua item makanan & minuman tanpa harga). Klik `Cetak Struk` / `Cetak Tiket (1x atau 2x rangkap)`. | Butuh cetak terpisah untuk customer saja atau tiket dapur/barista saja -> tersedia tombol cetak masing-masing. |
| **UC-06** | Cetak Ulang | Kasir | Buka riwayat shift aktif -> pilih transaksi -> klik `Cetak Ulang`. Struk Customer tercetak dengan watermark teks `Cetak Ulang`. | Transaksi status `VOID` -> tidak bisa dicetak ulang sebagai struk aktif. |
| **UC-07** | Dashboard Owner | Owner | Masuk ke Dashboard -> lihat KPI real-time, grafik Revenue Flow, Sales Split, Top Menu, dan monitoring shift kasir. Filter rentang tanggal. | Tidak ada transaksi pada tanggal dipilih -> tampil empty state yang bersih. |
| **UC-08** | Kelola Menu & Stok | Owner | Tambah/ubah menu, harga, kategori, atau toggle `Habis`. Perubahan langsung sinkron ke layar Kasir. | Hapus menu yang sudah pernah terjual -> sistem melakukan soft-delete (arsip) agar histori struk aman. |
| **UC-09** | Void Transaksi | Owner | Pilih transaksi di riwayat -> klik `Void` -> isi alasan pembatalan -> status berubah `VOID` dan otomatis dikurangi dari omzet bersih. | Alasan void kosong -> sistem menolak aksi void. |

---

## 6. Arah Desain UI/UX (Referensi Visual + Liquid Glass + Micro-Animations)

Sistem menggunakan **2 nuansa UI yang berbeda sesuai persona stakeholder**, dengan elemen **Liquid Glass** (efek kaca transparan `backdrop-filter: blur()`, border specular tipis `rgba(255,255,255,0.25)`, soft specular highlight) dan **micro-animations** di setiap detail:

### A. Tampilan Kasir (`/pos`) — *Clean Minimalist + Liquid Glass Floating Controls*
*(Menggabungkan referensi sidebar melengkung modern + layout POS kafe 2-kolom)*
- **Sidebar Kiri Gelap Melengkung:** Sidebar ramping dengan indikator aktif berbentuk kapsul melengkung (*fluid morphing active pill* saat berpindah tab POS / Riwayat / Shift).
- **Area Menu (Kiri-Tengah):**
  - Filter kategori horizontal dengan ikon minimalis + pill Liquid Glass melayang (`Semua`, `Minuman`, `Makanan`, lalu sub-kategori *Matcha Club*, *Kopsu Gang*, *Kue Balok*, dll).
  - Kartu menu bersih: nama menu, deskripsi singkat, harga, serta quick-pill varian/indikator jika bervarian. Saat di-hover/klik ada efek *tactile press* (`scale(0.97)`) dan *liquid shimmer* halus.
- **Panel Keranjang / Bills (Kanan):**
  - Header **floating glass card** menampilkan info shift & nama Kasir (`Brian`).
  - Input besar & menonjol untuk **Nomor Stand Pesanan (`#23`)** + segmen toggle animasi **Dine In / Takeaway**.
  - Daftar item masuk dengan animasi *spring slide-in*, badge catatan varian yang bisa langsung diklik edit, dan tombol CTA `Proses Bayar` dengan efek kilau halus (*subtle sheen*).

### B. Tampilan Owner (`/owner/dashboard`) — *Dark Liquid Glass Command Center*
*(Mengacu pada referensi dashboard gelap modern bertema Monokrom + aksen cahaya kaca cair)*
- **Top Floating Pill Navigation:** Bar navigasi kapsul kaca di atas (*Dashboard*, *Transaksi*, *Kelola Menu*, *Shift & Kasir*, *Laporan*) dengan indikator bergeser halus (*sliding glass pill*).
- **Bento Grid Kartu Liquid Glass:**
  - **Hero Revenue Card:** Angka omzet besar dengan *animated count-up* + persentase pertumbuhan dibanding kemarin.
  - **KPI Mini Cards:** Total Transaksi, Rata-rata Order, Total Item Terjual — masing-masing berlapis kaca gelap transparan di atas latar gradien lembut monokrom.
  - **Revenue Flow Bar Chart:** Batang grafik dengan hover tooltip kaca melayang (*frosted popover*) dan animasi tumbuh saat filter tanggal diganti.
  - **Category, Payment & Traffic Charts:** Diagram lingkaran/donut (Cash vs QRIS & Minuman vs Makanan), bar chart perbandingan kategori & Dine-In vs Takeaway, serta grafik jam sibuk (*Peak Hours*).
  - **Recent Transactions & Live Shift Stack:** Tumpukan kartu interaktif status kasir aktif + daftar transaksi terbaru dengan badge status (`PAID`, `VOID`).

### C. Detail Micro-Animations (Framer Motion / CSS Spring)
- **Page & Tab Transitions:** *Shared layoutId* untuk indikator tab & sidebar sehingga terasa seperti cairan mengalir.
- **Modal & Drawer:** Backdrop blur bertahap (`backdrop-blur-md`) + pop-in dengan kurva *spring* lembut.
- **Number Counter & Cart Badge:** Angka total harga & badge jumlah item beranimasi *tick-up/flip* setiap item ditambah/dikurangi.
- **Print Receipt Preview:** Kartu struk muncul meluncur ke atas layaknya kertas keluar dari printer thermal.

---

## 7. Format Cetakan Struk Asli (Mengacu Contoh Thermal Monokrom)

### A. Struk Customer
```text
             [LOGO MONOKROM]
         Monokrom Coffee Space
    Jl. Perwira No.7 Kecamatan Cilacap
      Tengah Kab. Cilacap Jawa Tengah
                  53223
             04/12/26/00028
----------------------------------------
Pelanggan  : 11
Transaksi  : 04 Des 2026, 20.40
Karyawan   : Brian
----------------------------------------
              [Cetak Ulang]
----------------------------------------
                Dine In
----------------------------------------
Katsu mentai dan telor
  1 x Rp25.000                  Rp25.000
Lychee tea
  2 x Rp12.000                  Rp24.000
----------------------------------------
Jumlah Item      : 2
Jumlah Kuantitas : 3
----------------------------------------
Subtotal         :              Rp49.000
Total            :              Rp49.000
Grand Total      :              Rp49.000
Tunai            :              Rp50.000
Kembali          :               Rp1.000
----------------------------------------
              Terima Kasih
     Instagram : @monokrom.coffeespace
```

### B. Tiket Dapur & Barista (Format Gabungan Identik — Tanpa Harga)
```text
             Dapur / Barista
             05/12/26/00092
----------------------------------------
                   23
----------------------------------------
Brian               05 Des 2026, 23.14
----------------------------------------
                Dine In
----------------------------------------
1 PCS x choco og
1 PCS x choco caramel
1 PCS x kue balok isi 3
  taro, cklt
1 PCS x pistaschio matcha
1 PCS x coklat matcha
```
*(Semua item minuman & makanan muncul bersama dalam satu tiket agar Dapur dan Barista sama-sama tahu kelengkapan pesanan untuk nomor stand tersebut; dapat dicetak rangkap untuk masing-masing bagian).*
