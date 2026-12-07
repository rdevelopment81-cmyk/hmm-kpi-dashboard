# Panduan Regenerasi & Operasional Website KPI HMM FEB UNPAK

> **Untuk siapa dokumen ini?**
> Dokumen ini ditulis khusus untuk pengurus (termasuk non-IT) agar dapat **mengoperasikan website/APK sehari-hari** dan **menyerahkan website ke angkatan kepengurusan berikutnya tanpa membuka codingan**.

- **Alamat Website & APK**: `https://hmm-kpi-dashboard.vercel.app`
- **Siapa Pengelola Utama (Admin)**: Akun dengan role **`hr_admin`**, serta Kepala Divisi berkode **`RND`** (*Research & Development*) dan **`HR`** (*Human Resources*).

---

## 1. Pembagian Hak Akses Pengguna

| Peran / Role | Menu & Tugas yang Bisa Dilakukan |
| :--- | :--- |
| **HR Admin** (`hr_admin`, Kadiv `RND`, Kadiv `HR`) | Akses penuh: kelola **Anggota** (ubah divisi, role, aktifkan akun, daftar/ganti/lepas kartu RFID, hapus akun), kelola **Rapat**, **Absensi** (termasuk **Daftar Kartu Kilat**), **Program Kerja**, **Jobdesk**, **Rekap KPI**, dan **Pengaturan** (Identitas Kabinet, Foto Halaman Depan, Bobot KPI, Kode Daftar, Kelola Divisi, Backup & Reset Periode). |
| **BPH** (Ketua Umum, Wakil Ketua, Sekretaris, Bendahara) | Melihat **Dashboard** rata-rata divisi, membuat/mengubah/menghapus **Program Kerja** & kepanitiaan, membuat/mengubah **Rapat**, mencatat **Absensi**, memantau **Jobdesk**, dan melihat/mencetak **Rekap KPI**. |
| **Kepala Divisi** (`kadiv`) | Mengelola **Program Kerja**, **Rapat**, **Jobdesk**, dan mencatat **Absensi** di lingkup divisinya (serta rapat umum), serta melihat daftar anggota dan rata-rata KPI divisi di **Dashboard**. |
| **Dewan Kegiatan** (Ketua Pelaksana, Sekretaris, Bendahara Proker) | Mengelola rapat proker terkait, mencatat **Absensi** (tab RFID & Manual) pada proker yang dipimpinnya, serta menugaskan/memantau **Jobdesk** di proker tersebut. *(Khusus Ketua Pelaksana juga dapat mengatur seksi & panitia proker.)* |
| **Koordinator Seksi** | Menambah/menghapus anggota seksi dan menugaskan/menghapus **Jobdesk** pada seksinya di halaman Detail Proker. |
| **Anggota** | Melihat KPI pribadi & perkembangan divisinya di **Dashboard**, melihat jadwal **Rapat**, melihat **Struktur Organisasi**, mengunggah bukti **Jobdesk**, serta mengubah profil, foto profil, dan kata sandi sendiri. |

---

## 2. Serah Terima Akun Infrastruktur (Di Luar Website)

Website ini berjalan gratis di atas **3 akun layanan**. Pengurus baru **tidak perlu mengedit kode**, cukup memiliki akses ke 3 akun ini agar kendali aset organisasi tidak hilang saat pengurus lama lulus:

1. **Supabase** *(Database, Login, Penyimpanan Foto & Bukti Jobdesk)*
   - Penting untuk memulihkan database jika ter-*pause* atau mengecek kuota penyimpanan gratis (database 500 MB, storage file 1 GB).
   - Pastikan pada menu **Authentication → URL Configuration**, *Site URL* adalah `https://hmm-kpi-dashboard.vercel.app` dan *Redirect URLs* memuat `https://hmm-kpi-dashboard.vercel.app/**` (supaya fitur *Lupa password?* selalu jalan).
2. **Vercel** *(Hosting Website)*
   - Tempat domain `https://hmm-kpi-dashboard.vercel.app` aktif. Tidak menjeda website meski sedang libur.
3. **GitHub** *(Penyimpanan Kode & Penjaga Database Otomatis)*
   - Berisi workflow **Supabase Keep-Alive** yang menyapa database Supabase setiap **2 hari sekali pukul 09.00 WIB** supaya Supabase paket gratis tidak tertidur setelah 7 hari sepi.
   - **Catatan 60 Hari**: Jika repository GitHub tidak ada pembaruan kode selama **60 hari berturut-turut**, GitHub akan menjeda jadwal otomatis tersebut sementara dan mengirim email. Pengurus cukup buka GitHub → tab **Actions** → pilih **Supabase Keep-Alive** → klik **Enable workflow** (lalu klik **Run workflow** bila perlu mengetes hingga centang hijau).

> [!CAUTION]
> **Keamanan Password**: Catat email & kata sandi ketiga akun di atas pada dokumen brankas internal pengurus (misalnya Google Drive inti BPH/RND). **Jangan pernah menuliskan password ke dalam file yang diunggah ke GitHub.**
>
> **Saran Organisasi**: Gunakan **email resmi organisasi yang permanen** (misalnya email divisi RND/HR) untuk akun pemilik Supabase, Vercel, dan GitHub, bukan email pribadi perorangan.

---

## 3. Langkah Regenerasi / Ganti Kepengurusan (100% dari Website)

Lakukan langkah berurutan ini setiap akhir masa jabatan oleh akun **HR Admin / Kadiv RND / Kadiv HR** lama:

### Langkah 1 — Unduh Backup Data Periode Lama
1. Login ke `https://hmm-kpi-dashboard.vercel.app` sebagai **HR Admin**.
2. Buka menu **Pengaturan & Profil → tab `Ganti Periode`**.
3. Klik tombol **`Download Backup KPI & Anggota (CSV)`**.
4. Simpan file `.csv` tersebut di arsip Google Drive organisasi (bisa dibuka dengan Microsoft Excel / Google Sheets) sebagai laporan akhir periode Anda.

### Langkah 2 — Reset Data Periode Baru
1. Masih di **Pengaturan & Profil → tab `Ganti Periode`**.
2. Pada bagian **Reset Data Periode Baru**, pilih **`2. Reset Total Ganti Angkatan`**.
   *(Gunakan opsi `1. Reset Kegiatan & KPI Saja` hanya jika akun pengurusnya tetap sama, misal evaluasi tengah periode).*
3. Pastikan kotak **`Pertahankan akun admin saya yang sedang login`** dalam keadaan **TERCENTANG**, supaya Anda tetap bisa mengawasi proses pendaftaran angkatan baru sebelum akun Anda dihapus.
   *(Jika kotak ini dimatikan, semua akun termasuk akun Anda akan dihapus, Anda langsung keluar ke halaman Masuk, dan orang **pertama** yang mendaftar otomatis menjadi HR Admin baru).*
4. Isi kolom **Nama Periode Baru** (contoh: `Periode 2026/2027`).
5. Ketik `RESET PERIODE` pada kotak konfirmasi, lalu klik **`Jalankan Reset Periode`**.

### Langkah 3 — Atur Identitas Kabinet, Foto Depan, Kode Daftar, & Divisi
1. Buka tab **`KPI & Organisasi`**:
   - Ubah **Nama Organisasi / Kabinet** (jika nama kabinet baru berbeda) dan cek **Nama Periode Kepengurusan**.
   - Ubah **Jabatan Penanda Tangan Laporan (Print PDF)** bila perlu.
   - Pada bagian **Foto Kepengurusan (Halaman Depan)**, unggah foto bersama pengurus baru (JPG/PNG/WebP maksimal 5 MB) agar langsung tampil di halaman depan.
   - Pada bagian **Keamanan Pendaftaran Akun Baru**, aktifkan sakelar **`Wajibkan Kode Akses saat Daftar`** dan isi kode mudah (contoh: `HMM2026`), lalu klik **`Simpan Pengaturan Organisasi & KPI`**.
   - Sesuaikan **Bobot Kehadiran & Jobdesk** jika periode baru mengubah persentase penilaian KPI.
2. Buka tab **`Kelola Divisi`**:
   - Tambahkan divisi baru, ubah nama/kode divisi yang berubah, atau hapus divisi yang tidak lagi digunakan *(divisi hanya bisa dihapus jika sudah tidak dipakai anggota/proker/rapat/jobdesk)*.

### Langkah 4 — Pendaftaran Pengurus Baru & Pengalihan HR Admin
1. Bagikan link **`https://hmm-kpi-dashboard.vercel.app`** beserta **Kode Akses Pendaftaran** ke grup WhatsApp pengurus baru.
2. Pengurus baru membuka halaman **Daftar**, mengisi nama, NPM, nomor WhatsApp, email, divisi, posisi, dan kode akses pendaftaran.
3. Setelah Kadiv RND / Kadiv HR baru mendaftar:
   - Pastikan akunnya muncul di menu **Anggota** (Kadiv `RND` dan `HR` otomatis punya akses HR Admin; Anda juga dapat menunjuk pengurus lain menjadi role **`HR Admin`** langsung lewat dropdown di halaman **Anggota**).
   - Minta admin baru mencoba login dan membuka menu **Pengaturan & Profil**.
4. Setelah admin baru berhasil masuk, minta **admin baru menghapus akun admin lama Anda** di halaman **Anggota** (klik tombol **Hapus** di baris akun lama).
5. *(Opsional)* Setelah semua pengurus baru selesai mendaftar, admin baru dapat mematikan sakelar Kode Akses Pendaftaran atau mengganti kodenya di **Pengaturan & Profil → KPI & Organisasi**.

---

## 4. Panduan Operasional Harian

### A. Pendaftaran Kartu RFID Anggota
Ada 2 cara mendaftarkan kartu ID pengurus:
1. **Lewat Menu Anggota** (cocok sebelum rapat jika kartu dipegang panitia):
   - Buka **Anggota** → cari nama / filter divisi → klik **Daftarkan Kartu RFID** → tempelkan kartu ke RFID Reader (atau ketik manual lalu **Simpan**).
2. **Lewat Fitur Daftar Kartu Kilat di Menu Absensi** (cocok langsung di meja absensi saat rapat):
   - HR Admin membuka **Absensi**, memilih rapat aktif, dan memastikan tab **Tap Kartu RFID** aktif.
   - Saat pengurus menempelkan kartu yang belum terdaftar, muncul panel **Daftarkan Kartu Kilat (UID: ...)** tepat di bawahnya.
   - Cari/pilih nama pemilik kartu tersebut → klik **`Daftarkan & Langsung Absen`**. Kartu langsung tertaut ke akunnya sekaligus langsung tercatat hadir/telat.
3. **Jika Kartu Hilang, Rusak, atau Salah Orang (`Lepas Kartu`)**:
   - Buka **Anggota** → klik **`Ganti Kartu RFID`** pada nama anggota tersebut → klik tombol merah **`Lepas Kartu`**.
   - Data absensi dan KPI sebelumnya tetap aman, sedangkan kartu lama langsung bebas atau tidak bisa dipakai lagi atas nama anggota tersebut.

### B. Mengelola Rapat & Absensi
1. Buat sesi kegiatan di **Rapat/Kegiatan → Kegiatan baru** (atau di dalam **Detail Program Kerja → Buat Rapat Proker**). Tentukan tanggal, jam mulai, dan toleransi terlambat (menit).
2. **Cara Hitung KPI Kehadiran**:
   - Status **`hadir`** dan **`telat`** dihitung hadir dalam persentase KPI.
   - Status **`izin`** dan **`sakit`** (diinput lewat tab **Absensi Manual / Izin / Sakit**) tetap tercatat rapi di daftar kehadiran untuk arsip, tetapi tidak dihitung hadir pada persentase KPI.
3. **Jika Salah Input Kehadiran**:
   - Buka halaman **Rapat/Kegiatan** → klik kartu rapat → klik ikon **Hapus** (tempat sampah) pada baris peserta yang salah input.

### C. Program Kerja (Proker) & Jobdesk
1. Buat proker di **Program Kerja → Tambah Proker**.
2. Masuk ke **Detail Proker** untuk menetapkan **Dewan Kegiatan** (Ketua Pelaksana, Sekretaris, Bendahara), menambah **Koordinator Seksi** + anggota seksinya, serta membuat rapat proker.
3. **Menugaskan & Mengumpulkan Jobdesk**:
   - Koordinator Seksi / Dewan Kegiatan / Kadiv / BPH / HR menugaskan jobdesk ke panitia dan bisa mengirim pengingat lewat tombol **`Beri Tahu via WA`**.
   - Anggota membuka **Jobdesk** → klik **`Kerjakan / Unggah Bukti`** → unggah PDF/foto/dokumen bukti. Status otomatis berubah menjadi **`Selesai`** dan masuk ke perhitungan KPI.

### D. Rekap KPI & Cetak Laporan Resmi
- HR Admin dan BPH membuka **Rekap KPI**:
  - Dapat memfilter berdasarkan **Periode** (Semua, Bulan Ini, 3 Bulan, 6 Bulan, 1 Tahun, atau Rentang Tanggal Custom), **Divisi**, atau status warna (**Hijau** `≥ 70`, **Kuning** `40–69`, **Merah** `< 40`).
  - Klik **`Export CSV`** untuk olah data di Excel, atau **`Cetak / PDF`** untuk mencetak laporan resmi lengkap dengan kop kabinet dan kolom tanda tangan.

### E. Lupa Kata Sandi & Instalasi APK / Aplikasi di HP
- **Lupa Password**: Di halaman **Masuk**, klik **`Lupa password?`**, masukkan email terdaftar, lalu buka tautan pada kotak masuk/spam email untuk membuat kata sandi baru. *(Bila email terlanjur didaftarkan dengan alamat email tidak aktif, minta HR Admin menghapus akun tersebut di menu Anggota agar bisa daftar ulang).*
- **Pasang di HP / Laptop**: Buka `https://hmm-kpi-dashboard.vercel.app` lewat Chrome (Android/Laptop) atau Safari (iPhone → Bagikan → *Tambahkan ke Layar Utama*) lalu ikuti banner **Pasang Aplikasi HMM KPI**. Selama domain Vercel sama, aplikasi terpasang otomatis ikut terbarui ketika website diperbarui.

---

## 5. Tanya Jawab Cepat (Jika Terjadi Masalah)

- **Kenapa saat halaman/fitur baru saja diperbarui tampilannya belum berubah di HP/Laptop?**
  Klik tombol **`Segarkan Halaman`** di Dashboard atau tekan `Ctrl + R` / tutup dan buka ulang aplikasinya 1 kali.
- **Kenapa website terasa tidak bisa login setelah lama sekali libur?**
  Cek email pemilik **Supabase** atau buka Dashboard Supabase. Jika proyek sempat tertidur, klik **Resume project**, lalu buka tab **Actions** di GitHub dan pastikan workflow **Supabase Keep-Alive** masih aktif (*Enable workflow*).
- **Kenapa fitur Lupa Password tidak langsung mengirim email saat dicoba berkali-kali?**
  Layanan email bawaan Supabase memiliki batas kiriman per jam. Tunggu beberapa saat sebelum mencoba lagi, dan pastikan cek folder **Spam**.
