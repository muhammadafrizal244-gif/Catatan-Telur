# Catatan Telur (versi sebenarnya)

React + Vite + Supabase. Tahap 1: login, peran (pekerja/pemilik), dan layar Entri.

## Menjalankan
1. Jalankan `schema.sql` di Supabase (SQL Editor).
2. Authentication > Users: buat dua akun (matikan konfirmasi email di pengaturan Auth):
   - `pemilik@faris-farm.app` (akun pemilik)
   - `pekerja@faris-farm.app` (satu akun bersama untuk semua pekerja)
3. Jadikan akun pertama pemilik (SQL Editor):
   `update profiles set role='pemilik', full_name='Pemilik' where id=(select id from auth.users where email='pemilik@faris-farm.app');`
4. `cp .env.example .env` lalu isi URL dan anon key dari Project Settings > API.
5. `npm install` lalu `npm run dev`. Masuk dengan nama pengguna `pemilik` atau `pekerja`.

## Deploy
Vercel atau Cloudflare Pages: build command `npm run build`, output `dist`, isi tiga variabel `.env` di pengaturan proyek.
