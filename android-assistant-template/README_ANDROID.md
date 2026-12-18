# IMRAN AI – Modul Natif Android Default Digital Assistant (Kotlin)

Projek Android Studio ini menyediakan integrasi rasmi **`VoiceInteractionService`**, **`VoiceInteractionSessionService`**, dan **`VoiceInteractionSession`** supaya **IMRAN AI** boleh dipilih sebagai **Default Digital Assistant** pada telefon Android 10+ (termasuk **Xiaomi 11T MIUI**, **Xiaomi HyperOS**, dan **Google Pixel**), menyokong:

1. **Tetapan Pembantu Lalai Sistem**: Muncul dalam *Settings > Apps > Default apps > Digital assistant app*.
2. **Pengaktifan Sistem**: Tekan & tahan butang Kuasa (jika disokong peranti), gesture sudut skrin (assist gesture), atau intent suara Android (`android.intent.action.ASSIST`).
3. **Antara Muka Pembantu Terapung**: Paparan kad pembantu terapung di atas aplikasi lain bersama animasi gelombang suara, butang mikrofon, butang papan kekunci, butang kamera, dan butang **"Buka Aplikasi IMRAN AI Penuh"**.
4. **Konteks Skrin & Privasi**: Mengakses `AssistContent` (URL web / data berstruktur aplikasi semasa) secara selamat melalui `onHandleAssist(state: AssistState)` dan hanya memproses tangkapan skrin (`onHandleScreenshot`) apabila pengguna memberi kebenaran secara jelas.
5. **Kawalan Perkakasan & Aplikasi (`DeviceController.kt`)**: Lampu suluh (`CameraManager.setTorchMode`), tetapan Bluetooth / Wi-Fi / Lokasi, dan pelancar aplikasi (WhatsApp, YouTube, Maps, Waze, dll.) dengan mematuhi sistem kebenaran Android.

---

## Langkah Membina & Menguji dalam Android Studio

1. Buka folder `android-assistant-template/` dalam **Android Studio (Ladybug atau lebih baharu)**.
2. Kemas kini `IMRAN_BACKEND_URL` dalam `app/build.gradle.kts` kepada URL aplikasi IMRAN AI anda yang sedang berjalan (contoh: URL Cloud Run atau pelayan produksi anda).
3. Sambungkan peranti Android sebenar (**Android 10 / API 29+** — Xiaomi 11T MIUI, Xiaomi HyperOS, atau Google Pixel) dengan *USB Debugging* diaktifkan, kemudian tekan **Run**.
4. Aktifkan IMRAN AI sebagai pembantu lalai:
   - **Xiaomi 11T (MIUI) / Xiaomi HyperOS**:
     1. Buka **Settings > Apps > Manage apps**.
     2. Tekan ikon **⋮ (Tiga titik)** di penjuru kanan atas > **Default apps > Assist & voice input**.
     3. Tekan **Digital assistant app** dan pilih **IMRAN AI**.
     4. Untuk butang Kuasa: **Settings > Additional settings > Gesture shortcuts > Launch Google Assistant / Power button** (aktifkan tekan & tahan 0.5s).
   - **Google Pixel (Android 10+)**:
     1. Buka **Settings > Apps > Default apps > Digital assistant app**.
     2. Tekan **Default digital assistant app** dan pilih **IMRAN AI**.
     3. Gunakan gesture leret dari penjuru bawah atau tekan & tahan butang Kuasa (*Settings > System > Gestures > Press & hold power button*).
5. Untuk menukar atau menyahaktifkan fungsi assistant pada bila-bila masa, pengguna boleh membuka tetapan pembantu lalai terus dari aplikasi IMRAN AI atau memilih semula pembantu lain dalam tetapan Android.
