# CBN Page Builder

Website builder untuk landing page campaign CBN (salvation, reshare konten, kesaksian).
Next.js di Vercel + Firebase (Auth, Firestore, Storage). Tanpa Apps Script.

## Status: Tahap B (editor drag & drop)

- Login staf dengan Google di `/admin`, hanya email yang ada di koleksi `staff`
- Daftar halaman, buat halaman baru (Salvation / Reshare / Kosong), ubah status Draft/Live
- Halaman publik di `/<slug>` dan per domain (koleksi `domains/{host}` → `pageId`)
- Pencatatan event di `/api/track` (counter harian per sumber traffic)
- Security rules Firestore & Storage

- Editor drag & drop (Puck) di `/admin/pages/{id}/edit`: blok Judul, Teks, Gambar (upload ke Storage), Video YouTube, Garis, Tombol, Spasi
- Pengaturan halaman (klik area kosong / root): palet warna, latar (putih/lembut/gradasi), logo, nomor WA, domain campaign
- Simpan dengan tombol **Publish** di editor; domain campaign otomatis didaftarkan ke koleksi `domains`

- Blok **Kotak**: wadah berwarna (pilih warna latar, warna teks, jarak dalam, lengkung sudut, garis tepi, bayangan); blok lain bisa di-drag ke dalamnya
- Zoom editor sampai 200% (lewat `patches/` + `patch-package`, otomatis terpasang saat `npm install`)
- Blok **Teks** berupa teks kaya: tebal, miring, garis bawah, bullet & nomor, sub-judul, perataan, serta **ukuran & warna per kata** (blok kata lalu pilih di menu)

Tahap berikutnya: alur salvation & leads (C), dashboard (D), kesaksian & reshare (E).

## Menjalankan di komputer

```bash
npm install
cp .env.example .env.local   # lalu isi FIREBASE_ADMIN_* dari file service account
npm run dev                  # http://localhost:3000
```

## Environment variables di Vercel

Salin semua variabel dari `.env.example` ke Vercel → Settings → Environment Variables.
`FIREBASE_ADMIN_CLIENT_EMAIL` dan `FIREBASE_ADMIN_PRIVATE_KEY` diambil dari file JSON service account
(`client_email` dan `private_key`). Jangan commit file JSON itu.

## Memasang security rules

Cara cepat: buka Firebase Console → Firestore → Rules, tempel isi `firestore.rules`, Publish.
Lalu Storage → Rules, tempel isi `storage.rules`, Publish.

Atau lewat CLI: `npm i -g firebase-tools && firebase login && firebase deploy --only firestore:rules,storage`.

## Struktur data

| Path | Isi |
| --- | --- |
| `pages/{pageId}` | slug, title, type, status, theme, background, showLogo, domains, waNumber, blocks |
| `pages/{pageId}/daily/{YYYY-MM-DD}` | counter event per hari + per sumber traffic |
| `pages/{pageId}/events/{id}` | event mentah (hapus otomatis via TTL `expireAt`, 90 hari) |
| `domains/{host}` | `pageId` untuk alamat seperti `keselamatan.vercel.app` |
| `staff/{email}` | `role`: `admin` atau `editor` |
