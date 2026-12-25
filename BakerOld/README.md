# Baker Old ERP

Website publik Baker Old untuk informasi dan menu roti, serta ERP internal untuk kasir, pemilik, dan super admin. Pemesanan dilakukan melalui platform eksternal. Dibuat dengan HTML, CSS, dan JavaScript tanpa proses build.

## Menjalankan lokal

- `home.html` adalah homepage publik Baker Old.
- `products.html` mengarahkan pengunjung ke menu publik di homepage.
- `workspace.html` adalah halaman ERP internal. Masuk menggunakan email dan kata sandi Firebase; role ditentukan dari profil staf Firestore.

## Hosting Firebase gratis (mode demo)

Project Firebase `bakerold-61dd2` memakai Firebase Hosting dan Firestore Spark. Firebase Authentication harus memakai provider **Email/Password**.

URL root `https://bakerold-61dd2.web.app/` menampilkan workspace ERP tanpa mengubah alamat. Homepage publik tetap tersedia di `/home.html`.

1. Deploy Hosting dan Firestore rules dengan `firebase deploy --only firestore:rules,hosting --project bakerold-61dd2`.
2. Di Firebase Console > Authentication, aktifkan Email/Password.
3. Di workspace pilih **Buat akun owner pertama kali**, masukkan `owner` dan kata sandi minimal 6 karakter. Verifikasi email `muhamad.ardika022@gmail.com`, lalu login dengan username `owner` atau email tersebut. Profil owner dibuat saat login pertama setelah verifikasi.
4. Untuk demo kasir bawaan, masukkan username `kasir`, pilih kata sandi minimal 6 karakter, lalu tekan **Buat akun kasir demo pertama kali**. Akun kasir tambahan dibuat di Authentication dan Firestore seperti di panel **Karyawan & akun**; buat juga `loginNames/{username-lowercase}` jika ingin login memakai username.
5. Untuk memindahkan data dari MySQL lokal, jalankan server PHP lokal dan buka `http://localhost:8001/migrate-local.html`. Login sebagai owner dan izinkan overwrite hanya jika memang ingin mengganti data Firestore.

Lokasi Firestore adalah Jakarta (`asia-southeast2`). `firebase-config.js` berisi konfigurasi web Firebase yang bersifat publik; jangan menaruh kata sandi atau service-account key di sana.

Mode gratis ini untuk demo/test, bukan transaksi toko nyata. State disimpan dalam satu dokumen Firestore yang dapat dibaca/ditulis semua akun staf, termasuk kasir; validasi transaksi dilakukan di browser dan tidak aman terhadap manipulasi. Portal pelanggan juga tidak tersinkron ke state ERP di mode gratis. Gunakan data contoh saja. Pemisahan data sensitif dan validasi transaksi server-side memerlukan backend server.

## Workspace

- **Kasir / Frontliner:** mencatat transaksi POS, memproses antrean sampai menandai pesanan siap, menyerahkan pesanan, melihat stok, serta melaporkan restok dan kerusakan aset.
- **Pemilik & Super Admin:** dashboard analitik, transaksi, resep/BOM, inventaris dan wastage, manajemen aset tetap, Finance, PO dan supplier, karyawan/role, absensi, payroll, katalog harga, promosi, bundling, serta CRM member.
- **Finance:** pilih bulan untuk melihat laba-rugi, arus kas, dan mengekspor laporan Excel bulanan (.xls) dengan nilai Rupiah; data transaksi, biaya, payroll, servis aset, serta penyusutan difilter ke periode tersebut.

Menu owner mendemonstrasikan alur BOM yang mengurangi stok bahan saat penjualan POS maupun portal pelanggan; laporan restok kasir dan purchase order perlu disetujui owner sebelum stok bertambah saat barang diterima. Data demo mencakup bahan resep contoh, biaya produk contoh, dan supplier awal. Owner dapat mencatat OPEX, wastage, mutasi cabang, membuat akun kasir, mengatur diskon kode dan bundling, serta mengelola poin member. Poin portal diberikan saat pesanan diserahkan.

Modul **Aset & peralatan** menyimpan identitas mesin, pembelian, supplier, garansi, masa manfaat, nilai residu, lokasi, jadwal servis, biaya perbaikan, mutasi, dan disposal. Finance menghitung penyusutan garis lurus per bulan, nilai buku aset aktif, dan laba/rugi pelepasan. Pengingat servis dan garansi ditampilkan saat jatuh tempo dalam 30 hari; laporan kerusakan kasir masuk ke antrian Owner.

Katalog roti dan paket, harga, serta foto produk diambil dari [Baker Old - Lontar Tanah Abang di GrabFood](https://food.grab.com/id/id/restaurant/baker-old-lontar-tanah-abang-delivery/6-C7VVKAUANA5GAX) pada 11 Oktober 2026. Harga promo yang tampil saat itu dipakai sebagai harga jual, dengan harga normal dicantumkan sebagai pembanding. Harga dan promo Grab dapat berubah; sinkronkan kembali sebelum digunakan. Foto disimpan lokal di `assets/grab-menu/`; halaman Grab tidak menyediakan foto terpisah untuk varian Pandan Coklat, sehingga katalog memakai foto Baker Old Coklat sebagai pengganti.

Angka biaya, stok, supplier, dan transaksi awal hanya data contoh. Laporan laba/rugi merupakan estimasi dari BOM serta transaksi yang selesai. State di Firebase demo disimpan di Firestore dan dicache di `localStorage`; mutasi antar cabang tetap simulasi lokal, bukan sinkronisasi gudang lintas lokasi.

Mode lokal lama memakai database MySQL melalui API PHP. Kredensial MySQL lokal ada di `api/config.local.php` dan file tersebut tidak diunggah ke Firebase Hosting.

## Koneksi MySQL lokal (XAMPP)

1. Jalankan MySQL dan Apache dari XAMPP Control Panel. phpMyAdmin tersedia di `http://localhost/phpmyadmin`.
2. Di phpMyAdmin, pilih **Import** dan impor file `database-mysql.sql`. File tersebut membuat database `baker_old_app` dan tabel `app_state`.
3. Salin `api/config.local.example.php` menjadi `api/config.local.php`, lalu isi `password` dengan kata sandi akun MySQL lokal. File konfigurasi lokal ini diabaikan Git; jangan masukkan kata sandi ke JavaScript.
4. Buka terminal pada folder proyek dan jalankan `C:\xampp\php\php.exe -S 127.0.0.1:8001`.
5. Untuk mengimpor state MySQL ke Firebase, buka `http://localhost:8001/migrate-local.html`. Firebase Hosting tidak menjalankan PHP.

API migrasi hanya menerima koneksi dari komputer lokal. State lama tersimpan sebagai JSON di tabel `app_state`; helper migrasi menyalinnya ke Firestore dan mengosongkan akun/kata sandi custom lama. Jika port 8001 sudah digunakan, jalankan server pada port lain dan sesuaikan URL helper.

Login memakai Firebase Authentication. Pilihan **Ingat saya** menentukan persistensi sesi Firebase. Reset kata sandi menggunakan tautan email Firebase.

Form kontak masih menggunakan Supabase bila URL dan anon key diisi; jika tidak, pesannya disimpan secara lokal. Skema `database.sql` adalah skema Supabase khusus pesan kontak. Skema MySQL ERP lokal terpisah di `database-mysql.sql`.

## Penyimpanan formulir kontak dengan Supabase

1. Buat project di Supabase.
2. Jalankan `database.sql` lewat SQL Editor.
3. Salin Project URL dan anon/publishable key dari Project Settings > API.
4. Isi konstanta `SUPABASE_URL` dan `SUPABASE_ANON_KEY` di bagian atas `script.js`.

Jangan pernah menaruh `service_role` key di frontend. Kebijakan database yang ada hanya mengizinkan pengunjung mengirim pesan kontak.

## Publikasi dengan GitHub Pages

1. Unggah file proyek ke branch `main` pada repository GitHub.
2. Buka Settings > Pages, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu tekan Save.
3. Setelah workflow selesai, buka URL Pages yang ditampilkan di Settings > Pages.

Alamat, jam buka, harga, stok awal, data transaksi, dan foto adalah konten contoh. Sesuaikan dengan data operasional toko sebelum dipublikasikan.