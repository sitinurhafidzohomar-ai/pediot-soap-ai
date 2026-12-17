# PediOT SOAP AI — Sistem Dokumentasi Klinikal Unit Terapi Cara Kerja (Paediatric)

Sistem dokumentasi klinikal **PediOT SOAP AI** dibina khas untuk kegunaan Unit Terapi Cara Kerja (Paediatrik), lengkap dengan aliran kerja **Select Therapist → Choose Clinical Program → Client Profile → Patient Progress → KKM School Readiness Assessment (70 item / 7 komponen) → Penjanaan Nota SOAP → Simpan & Bandingkan Sesi**.

---

## Cara Paling Senang Terus Guna (Offline / Komputer & Telefon)

1. Buka folder projek ini dan **klik dua kali fail [`index.html`](index.html)** (atau klik [`start-app.bat`](start-app.bat)).
2. Pilih nama **Therapist**, kemudian pilih modul **School Readiness**.
3. Untuk tukar nama Hospital/Klinik, tambah senarai Terapis, atau masukkan Gemini API Key (pilihan), klik butang **⚙️ Settings**.
4. Semua data pesakit dan sesi disimpan secara automatik dalam pelayar (browser) serta boleh di-export/import sebagai fail JSON melalui **Settings → Data Backup**.

> **Nota AI:** Sistem ini sudah dilengkapi **Built-in Clinical OT SOAP Engine** yang boleh menjana nota SOAP lengkap secara automatik walaupun **tanpa** Gemini API Key. Jika anda mahu guna AI Gemini, masukkan sahaja API Key dalam **⚙️ Settings**.

---

## Cara Deploy ke `script.google.com` + Google Sheets (Jika Mahu Kongsi Data Satu Unit)

Jika mahu sistem ini dibuka melalui pautan web `script.google.com` dan berkongsi rekod pesakit dalam **Google Sheets** seperti dalam gambar contoh:

1. Buka **Google Sheets** baharu (contoh: `Database PediOT SOAP`).
2. Di menu atas, klik **Extensions → Apps Script**.
3. Gantikan kandungan `Code.gs` dengan kod daripada [`gas/Code.gs`](gas/Code.gs).
4. Klik `+` di sebelah *Files* → pilih **HTML** → namakan `Index` (jadi `Index.html`).
5. Untuk `Index.html`, jalankan skrip pembina atau salin kandungan [`gas/Index.html`](gas/Index.html).
6. *(Pilihan)* Jika mahu AI Gemini di server Google Apps Script: pergi ke **Project Settings → Script Properties → Add script property**:
   - Property: `GEMINI_API_KEY`
   - Value: *(API key Gemini anda)*
7. Klik **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone** (atau **Anyone within your organization**)
8. Salin pautan Web App yang terhasil dan buka di komputer atau telefon unit anda!
