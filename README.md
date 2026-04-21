# ScanJawab

Aplikasi web ringan untuk membuat template lembar jawaban, mengatur kunci jawaban, lalu memindai hasil siswa dari kamera atau upload foto.

## Fitur

- Atur jumlah soal 1-60 dan pilihan jawaban A-D atau A-E
- Susun kunci jawaban langsung dari UI
- Generate template LJK siap print
- Scan dari kamera HP/laptop atau upload gambar
- Koreksi otomatis dan tampilkan skor per siswa
- Export hasil ke CSV

## Cara pakai

1. Buka file `index.html` di browser modern.
2. Atur nama ujian, jumlah soal, pilihan jawaban, dan kunci.
3. Klik `Buat Lembar Jawaban`, lalu `Print Template`.
4. Minta siswa mengisi lembar tersebut.
5. Upload foto lembar atau gunakan kamera.
6. Klik `Proses Scan` untuk melihat hasil.

## Catatan

- MVP ini paling akurat jika menggunakan template yang dibuat dari aplikasi ini sendiri.
- Foto sebaiknya diambil dari atas, terang, dan keempat marker hitam terlihat.
- Belum menggunakan perspective correction penuh seperti produk komersial. Saat ini normalisasi masih berbasis deteksi marker dan crop.
