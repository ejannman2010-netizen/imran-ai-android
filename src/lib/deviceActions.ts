import { DeviceActionData } from '../types';

let activeTorchStream: MediaStream | null = null;
let torchCurrentlyOn = false;

export function isFlashlightOn(): boolean {
  return torchCurrentlyOn;
}

export async function setDeviceFlashlight(enable: boolean): Promise<{
  ok: boolean;
  active: boolean;
  message: string;
}> {
  if (!enable) {
    try {
      if (activeTorchStream) {
        for (const track of activeTorchStream.getVideoTracks()) {
          try {
            await track.applyConstraints({
              advanced: [{ torch: false } as unknown as MediaTrackConstraintSet],
            });
          } catch {
            // ignore constraint errors on stop
          }
          track.stop();
        }
        activeTorchStream = null;
      }
      torchCurrentlyOn = false;
      return { ok: true, active: false, message: 'Lampu suluh telah dimatikan.' };
    } catch {
      torchCurrentlyOn = false;
      return { ok: true, active: false, message: 'Lampu suluh dimatikan.' };
    }
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return {
      ok: false,
      active: false,
      message: 'Pelayar ini tidak menyokong kawalan kamera/lampu suluh secara langsung.',
    };
  }

  try {
    if (!activeTorchStream) {
      activeTorchStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
    }
    const track = activeTorchStream.getVideoTracks()[0];
    if (!track) {
      throw new Error('Kamera belakang tidak ditemui.');
    }

    const caps = (track.getCapabilities ? track.getCapabilities() : {}) as {
      torch?: boolean;
    };
    if (caps.torch === false) {
      throw new Error('Peranti ini tidak mempunyai lampu suluh (torch) yang boleh dikawal dari web.');
    }

    await track.applyConstraints({
      advanced: [{ torch: true } as unknown as MediaTrackConstraintSet],
    });
    torchCurrentlyOn = true;
    return { ok: true, active: true, message: 'Lampu suluh peranti berjaya dihidupkan.' };
  } catch (err) {
    if (activeTorchStream) {
      activeTorchStream.getTracks().forEach((t) => t.stop());
      activeTorchStream = null;
    }
    torchCurrentlyOn = false;
    const msg =
      err instanceof Error
        ? err.message
        : 'Gagal menghidupkan lampu suluh. Pastikan kebenaran kamera diberikan pada telefon Android.';
    return { ok: false, active: false, message: msg };
  }
}

const KNOWN_APPS: Array<{
  keys: string[];
  label: string;
  packageName: string;
  intentUri: string;
  fallbackUrl?: string;
}> = [
  {
    keys: ['whatsapp', 'wa'],
    label: 'WhatsApp',
    packageName: 'com.whatsapp',
    intentUri: 'intent://send#Intent;package=com.whatsapp;scheme=whatsapp;end',
    fallbackUrl: 'https://wa.me/',
  },
  {
    keys: ['youtube', 'yt'],
    label: 'YouTube',
    packageName: 'com.google.android.youtube',
    intentUri: 'intent://www.youtube.com/#Intent;package=com.google.android.youtube;scheme=https;end',
    fallbackUrl: 'https://www.youtube.com',
  },
  {
    keys: ['maps', 'google maps', 'peta'],
    label: 'Google Maps',
    packageName: 'com.google.android.apps.maps',
    intentUri: 'intent://maps.google.com/#Intent;package=com.google.android.apps.maps;scheme=https;end',
    fallbackUrl: 'https://maps.google.com',
  },
  {
    keys: ['waze'],
    label: 'Waze',
    packageName: 'com.waze',
    intentUri: 'intent://waze.com/ul#Intent;package=com.waze;scheme=https;end',
    fallbackUrl: 'https://waze.com/ul',
  },
  {
    keys: ['spotify'],
    label: 'Spotify',
    packageName: 'com.spotify.music',
    intentUri: 'intent://open.spotify.com/#Intent;package=com.spotify.music;scheme=https;end',
    fallbackUrl: 'https://open.spotify.com',
  },
  {
    keys: ['tiktok'],
    label: 'TikTok',
    packageName: 'com.zhiliaoapp.musically',
    intentUri: 'intent://www.tiktok.com/#Intent;package=com.zhiliaoapp.musically;scheme=https;end',
    fallbackUrl: 'https://www.tiktok.com',
  },
  {
    keys: ['telegram'],
    label: 'Telegram',
    packageName: 'org.telegram.messenger',
    intentUri: 'intent://resolve#Intent;package=org.telegram.messenger;scheme=tg;end',
    fallbackUrl: 'https://t.me/',
  },
  {
    keys: ['instagram', 'ig'],
    label: 'Instagram',
    packageName: 'com.instagram.android',
    intentUri: 'intent://www.instagram.com/#Intent;package=com.instagram.android;scheme=https;end',
    fallbackUrl: 'https://www.instagram.com',
  },
  {
    keys: ['facebook', 'fb'],
    label: 'Facebook',
    packageName: 'com.facebook.katana',
    intentUri: 'intent://facewebmodal/#Intent;package=com.facebook.katana;scheme=fb;end',
    fallbackUrl: 'https://www.facebook.com',
  },
  {
    keys: ['gmail', 'emel', 'email', 'mail'],
    label: 'Gmail',
    packageName: 'com.google.android.gm',
    intentUri: 'intent:#Intent;package=com.google.android.gm;end',
    fallbackUrl: 'mailto:',
  },
  {
    keys: ['kamera', 'camera'],
    label: 'Kamera',
    packageName: 'android.media.action.IMAGE_CAPTURE',
    intentUri: 'intent:#Intent;action=android.media.action.IMAGE_CAPTURE;end',
  },
  {
    keys: ['jam', 'penggera', 'alarm', 'clock'],
    label: 'Jam & Penggera',
    packageName: 'android.intent.action.SHOW_ALARMS',
    intentUri: 'intent:#Intent;action=android.intent.action.SHOW_ALARMS;end',
  },
  {
    keys: ['kalkulator', 'calculator', 'kira'],
    label: 'Kalkulator',
    packageName: 'com.google.android.calculator',
    intentUri: 'intent:#Intent;package=com.google.android.calculator;end',
  },
  {
    keys: ['kalendar', 'calendar'],
    label: 'Kalendar',
    packageName: 'com.google.android.calendar',
    intentUri: 'intent:#Intent;package=com.google.android.calendar;end',
  },
  {
    keys: ['chrome', 'pelayar', 'browser'],
    label: 'Google Chrome',
    packageName: 'com.android.chrome',
    intentUri: 'intent://#Intent;package=com.android.chrome;end',
  },
  {
    keys: ['play store', 'google play', 'kedai aplikasi', 'store'],
    label: 'Google Play Store',
    packageName: 'com.android.vending',
    intentUri: 'intent://play.google.com/store#Intent;package=com.android.vending;scheme=https;end',
    fallbackUrl: 'https://play.google.com/store',
  },
  {
    keys: ['galeri', 'gallery', 'foto', 'photos', 'gambar'],
    label: 'Galeri / Google Photos',
    packageName: 'com.google.android.apps.photos',
    intentUri: 'intent:#Intent;package=com.google.android.apps.photos;end',
  },
  {
    keys: ['fail', 'files', 'pengurus fail', 'file manager'],
    label: 'Fail (Files)',
    packageName: 'com.google.android.apps.nbu.files',
    intentUri: 'intent:#Intent;package=com.google.android.apps.nbu.files;end',
  },
  {
    keys: ['telefon', 'phone', 'pendail', 'call'],
    label: 'Telefon',
    packageName: 'com.google.android.dialer',
    intentUri: 'tel:',
  },
  {
    keys: ['mesej', 'messages', 'sms'],
    label: 'Mesej (SMS)',
    packageName: 'com.google.android.apps.messaging',
    intentUri: 'sms:',
  },
  {
    keys: ['grab'],
    label: 'Grab',
    packageName: 'com.grabtaxi.passenger',
    intentUri: 'intent://grab.com/#Intent;package=com.grabtaxi.passenger;scheme=https;end',
    fallbackUrl: 'https://grab.com',
  },
  {
    keys: ['shopee'],
    label: 'Shopee',
    packageName: 'com.shopee.my',
    intentUri: 'intent://shopee.com.my/#Intent;package=com.shopee.my;scheme=https;end',
    fallbackUrl: 'https://shopee.com.my',
  },
  {
    keys: ['lazada'],
    label: 'Lazada',
    packageName: 'com.lazada.android',
    intentUri: 'intent://www.lazada.com.my/#Intent;package=com.lazada.android;scheme=https;end',
    fallbackUrl: 'https://www.lazada.com.my',
  },
  {
    keys: ['touch n go', 'tng', 'ewallet', "touch 'n go"],
    label: "Touch 'n Go eWallet",
    packageName: 'my.com.tngdigital.ewallet',
    intentUri: 'intent:#Intent;package=my.com.tngdigital.ewallet;end',
  },
  {
    keys: ['mae', 'maybank', 'm2u'],
    label: 'MAE by Maybank2u',
    packageName: 'com.maybank2u.life',
    intentUri: 'intent:#Intent;package=com.maybank2u.life;end',
  },
  {
    keys: ['google meet', 'meet'],
    label: 'Google Meet',
    packageName: 'com.google.android.apps.meetings',
    intentUri: 'intent://meet.google.com/#Intent;package=com.google.android.apps.meetings;scheme=https;end',
    fallbackUrl: 'https://meet.google.com',
  },
  {
    keys: ['zoom'],
    label: 'Zoom',
    packageName: 'us.zoom.videomeetings',
    intentUri: 'intent://zoom.us/#Intent;package=us.zoom.videomeetings;scheme=https;end',
    fallbackUrl: 'https://zoom.us',
  },
  {
    keys: ['keep', 'nota google'],
    label: 'Google Keep',
    packageName: 'com.google.android.keep',
    intentUri: 'intent://keep.google.com/#Intent;package=com.google.android.keep;scheme=https;end',
    fallbackUrl: 'https://keep.google.com',
  },
  {
    keys: ['youtube music', 'yt music', 'muzik'],
    label: 'YouTube Music',
    packageName: 'com.google.android.apps.youtube.music',
    intentUri: 'intent://music.youtube.com/#Intent;package=com.google.android.apps.youtube.music;scheme=https;end',
    fallbackUrl: 'https://music.youtube.com',
  },
  {
    keys: ['netflix'],
    label: 'Netflix',
    packageName: 'com.netflix.mediaclient',
    intentUri: 'intent://www.netflix.com/#Intent;package=com.netflix.mediaclient;scheme=https;end',
    fallbackUrl: 'https://www.netflix.com',
  },
  {
    keys: ['twitter', 'x.com'],
    label: 'X (Twitter)',
    packageName: 'com.twitter.android',
    intentUri: 'intent://x.com/#Intent;package=com.twitter.android;scheme=https;end',
    fallbackUrl: 'https://x.com',
  },
];

const SETTINGS_INTENTS: Record<string, { label: string; androidAction: string; intentUri: string }> = {
  bluetooth: {
    label: 'Tetapan Bluetooth',
    androidAction: 'android.settings.BLUETOOTH_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.BLUETOOTH_SETTINGS;end',
  },
  wifi: {
    label: 'Tetapan Wi-Fi',
    androidAction: 'android.settings.WIFI_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.WIFI_SETTINGS;end',
  },
  location: {
    label: 'Tetapan Lokasi (GPS)',
    androidAction: 'android.settings.LOCATION_SOURCE_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.LOCATION_SOURCE_SETTINGS;end',
  },
  mobile_data: {
    label: 'Tetapan Data Mudah Alih',
    androidAction: 'android.settings.WIRELESS_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.WIRELESS_SETTINGS;end',
  },
  hotspot: {
    label: 'Tetapan Hotspot & Penambatan',
    androidAction: 'android.settings.WIRELESS_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.WIRELESS_SETTINGS;end',
  },
  airplane: {
    label: 'Tetapan Mod Pesawat',
    androidAction: 'android.settings.AIRPLANE_MODE_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.AIRPLANE_MODE_SETTINGS;end',
  },
  sound: {
    label: 'Tetapan Bunyi & Getaran',
    androidAction: 'android.settings.SOUND_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.SOUND_SETTINGS;end',
  },
  display: {
    label: 'Tetapan Paparan & Kecerahan',
    androidAction: 'android.settings.DISPLAY_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.DISPLAY_SETTINGS;end',
  },
  battery: {
    label: 'Tetapan Bateri',
    androidAction: 'android.intent.action.POWER_USAGE_SUMMARY',
    intentUri: 'intent:#Intent;action=android.intent.action.POWER_USAGE_SUMMARY;end',
  },
  storage: {
    label: 'Tetapan Storan & Simpanan',
    androidAction: 'android.settings.INTERNAL_STORAGE_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.INTERNAL_STORAGE_SETTINGS;end',
  },
  notifications: {
    label: 'Tetapan Pemberitahuan',
    androidAction: 'android.settings.NOTIFICATION_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.NOTIFICATION_SETTINGS;end',
  },
  security: {
    label: 'Tetapan Keselamatan & Privasi',
    androidAction: 'android.settings.SECURITY_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.SECURITY_SETTINGS;end',
  },
  nfc: {
    label: 'Tetapan NFC',
    androidAction: 'android.settings.NFC_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.NFC_SETTINGS;end',
  },
  date: {
    label: 'Tetapan Tarikh & Masa',
    androidAction: 'android.settings.DATE_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.DATE_SETTINGS;end',
  },
  language: {
    label: 'Tetapan Bahasa & Input',
    androidAction: 'android.settings.LOCALE_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.LOCALE_SETTINGS;end',
  },
  assistant: {
    label: 'Tetapan Pembantu Digital Lalai',
    androidAction: 'android.settings.VOICE_INPUT_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.VOICE_INPUT_SETTINGS;end',
  },
  apps: {
    label: 'Tetapan Aplikasi',
    androidAction: 'android.settings.APPLICATION_SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.APPLICATION_SETTINGS;end',
  },
  general: {
    label: 'Tetapan Telefon',
    androidAction: 'android.settings.SETTINGS',
    intentUri: 'intent:#Intent;action=android.settings.SETTINGS;end',
  },
};

type ImranAndroidNativeBridge = {
  setFlashlight?: (enable: boolean) => string;
  openSetting?: (androidAction: string, label: string) => string;
  launchApp?: (packageName: string, label: string) => string;
};

function getAndroidBridge(): ImranAndroidNativeBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { ImranAndroidBridge?: ImranAndroidNativeBridge };
  return win.ImranAndroidBridge || null;
}

function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent);
}

function triggerUriNavigation(uri: string) {
  const link = document.createElement('a');
  link.href = uri;
  link.rel = 'noopener noreferrer';
  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    link.target = '_blank';
  }
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const VALID_ACTIONS = new Set<DeviceActionData['action']>([
  'flashlight_on',
  'flashlight_off',
  'bluetooth',
  'open_settings',
  'open_app',
  'dial',
  'sms',
  'email',
  'maps',
  'open_url',
  'open_assistant',
  'share_screen',
]);

export function normalizeDeviceActionPayload(raw: Record<string, unknown>): DeviceActionData {
  const rawAction = String(raw.action || 'open_app') as DeviceActionData['action'];
  const action = VALID_ACTIONS.has(rawAction) ? rawAction : 'open_app';
  const settingKey = typeof raw.settingKey === 'string'
    ? (raw.settingKey as DeviceActionData['settingKey'])
    : undefined;
  const appName = typeof raw.appName === 'string' ? raw.appName : undefined;
  const target = typeof raw.target === 'string' ? raw.target : undefined;
  const packageName = typeof raw.packageName === 'string' ? raw.packageName : undefined;
  const label =
    typeof raw.label === 'string' && raw.label.trim()
      ? raw.label.trim()
      : appName || target || 'Tindakan Peranti';

  return {
    action,
    label,
    appName,
    settingKey,
    packageName,
    target,
    note: typeof raw.note === 'string' ? raw.note : undefined,
  };
}

export async function executeDeviceAction(
  actionData: DeviceActionData,
  onOpenAssistant?: () => void
): Promise<{ ok: boolean; message: string; torchActive?: boolean }> {
  const bridge = getAndroidBridge();

  if (actionData.action === 'flashlight_on') {
    if (bridge?.setFlashlight) {
      const msg = bridge.setFlashlight(true);
      torchCurrentlyOn = true;
      return { ok: true, message: msg || 'Lampu suluh dihidupkan.', torchActive: true };
    }
    const res = await setDeviceFlashlight(true);
    return { ok: res.ok, message: res.message, torchActive: res.active };
  }

  if (actionData.action === 'flashlight_off') {
    if (bridge?.setFlashlight) {
      const msg = bridge.setFlashlight(false);
      torchCurrentlyOn = false;
      return { ok: true, message: msg || 'Lampu suluh dimatikan.', torchActive: false };
    }
    const res = await setDeviceFlashlight(false);
    return { ok: res.ok, message: res.message, torchActive: res.active };
  }

  if (actionData.action === 'open_assistant' || actionData.action === 'share_screen') {
    onOpenAssistant?.();
    return {
      ok: true,
      message:
        actionData.action === 'share_screen'
          ? 'Membuka paparan Live Assistant untuk berkongsi skrin anda.'
          : 'Pembantu Suara Langsung IMRAN AI dibuka.',
    };
  }

  if (actionData.action === 'bluetooth') {
    if (bridge?.openSetting) {
      const msg = bridge.openSetting(
        SETTINGS_INTENTS.bluetooth.androidAction,
        SETTINGS_INTENTS.bluetooth.label
      );
      return { ok: true, message: msg || 'Membuka Tetapan Bluetooth Android.' };
    }
    if (isAndroidDevice()) {
      triggerUriNavigation(SETTINGS_INTENTS.bluetooth.intentUri);
      return {
        ok: true,
        message: 'Membuka Tetapan Bluetooth Android (anda boleh hidupkan atau padankan peranti di situ).',
      };
    }
    const navWithBt = navigator as Navigator & {
      bluetooth?: { requestDevice: (opts: { acceptAllDevices: boolean }) => Promise<unknown> };
    };
    if (navWithBt.bluetooth?.requestDevice) {
      try {
        await navWithBt.bluetooth.requestDevice({ acceptAllDevices: true });
        return { ok: true, message: 'Pemilih peranti Bluetooth dibuka.' };
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error
              ? `Pemilih Bluetooth ditutup: ${err.message}`
              : 'Pemilih Bluetooth dibatalkan.',
        };
      }
    }
    return {
      ok: false,
      message:
        'Pelayar desktop ini menyekat buka tetapan Bluetooth terus. Pada telefon Android, perintah ini membuka Tetapan Bluetooth sistem.',
    };
  }

  if (actionData.action === 'open_settings') {
    const rawKey = (actionData.settingKey || actionData.appName || actionData.target || 'general')
      .toLowerCase()
      .trim();
    const resolvedKey =
      SETTINGS_INTENTS[rawKey]
        ? rawKey
        : rawKey.includes('bluetooth')
          ? 'bluetooth'
          : rawKey.includes('wifi') || rawKey.includes('wi-fi')
            ? 'wifi'
            : rawKey.includes('lokasi') || rawKey.includes('gps') || rawKey.includes('location')
              ? 'location'
              : rawKey.includes('hotspot') || rawKey.includes('tether')
                ? 'hotspot'
                : rawKey.includes('data')
                  ? 'mobile_data'
                  : rawKey.includes('pesawat') || rawKey.includes('airplane') || rawKey.includes('flight')
                    ? 'airplane'
                    : rawKey.includes('bunyi') || rawKey.includes('sound') || rawKey.includes('audio') || rawKey.includes('volume')
                      ? 'sound'
                      : rawKey.includes('paparan') || rawKey.includes('display') || rawKey.includes('kecerahan') || rawKey.includes('brightness')
                        ? 'display'
                        : rawKey.includes('bateri') || rawKey.includes('battery')
                          ? 'battery'
                          : rawKey.includes('storan') || rawKey.includes('storage') || rawKey.includes('simpanan')
                            ? 'storage'
                            : rawKey.includes('notifikasi') || rawKey.includes('pemberitahuan') || rawKey.includes('notification')
                              ? 'notifications'
                              : rawKey.includes('keselamatan') || rawKey.includes('security') || rawKey.includes('privasi')
                                ? 'security'
                                : rawKey.includes('nfc')
                                  ? 'nfc'
                                  : rawKey.includes('tarikh') || rawKey.includes('masa') || rawKey.includes('date')
                                    ? 'date'
                                    : rawKey.includes('bahasa') || rawKey.includes('language')
                                      ? 'language'
                                      : rawKey.includes('pembantu') || rawKey.includes('assistant')
                                        ? 'assistant'
                                        : rawKey.includes('aplikasi') || rawKey.includes('app')
                                          ? 'apps'
                                          : 'general';

    const entry = SETTINGS_INTENTS[resolvedKey] || SETTINGS_INTENTS.general;
    if (bridge?.openSetting) {
      const msg = bridge.openSetting(entry.androidAction, entry.label);
      return { ok: true, message: msg || `Membuka ${entry.label}...` };
    }
    if (isAndroidDevice()) {
      triggerUriNavigation(entry.intentUri);
      return { ok: true, message: `Membuka ${entry.label}...` };
    }
    return {
      ok: false,
      message: `${entry.label} hanya boleh dibuka terus melalui Intent Android pada peranti Android.`,
    };
  }

  if (actionData.action === 'dial') {
    const phone = (actionData.target || '').replace(/[^0-9+*#]/g, '');
    if (!phone) return { ok: false, message: 'Tiada nombor telefon dibekalkan.' };
    triggerUriNavigation(`tel:${phone}`);
    return { ok: true, message: `Membuka pendail telefon untuk ${phone}...` };
  }

  if (actionData.action === 'sms') {
    const phone = (actionData.target || '').replace(/[^0-9+*#]/g, '');
    triggerUriNavigation(`sms:${phone}`);
    return { ok: true, message: `Membuka aplikasi SMS...` };
  }

  if (actionData.action === 'email') {
    const target = (actionData.target || '').trim();
    triggerUriNavigation(`mailto:${encodeURIComponent(target)}`);
    return { ok: true, message: 'Membuka aplikasi e-mel...' };
  }

  if (actionData.action === 'maps') {
    const q = encodeURIComponent((actionData.target || '').trim());
    const uri = isAndroidDevice()
      ? `intent://maps.google.com/maps?q=${q}#Intent;package=com.google.android.apps.maps;scheme=https;end`
      : `https://maps.google.com/?q=${q}`;
    triggerUriNavigation(uri);
    return { ok: true, message: 'Membuka Google Maps...' };
  }

  if (actionData.action === 'open_url') {
    const url = (actionData.target || '').trim();
    if (/^https?:\/\//i.test(url)) {
      triggerUriNavigation(url);
      return { ok: true, message: `Membuka pautan ${url}...` };
    }
    return { ok: false, message: 'URL tidak sah.' };
  }

  if (actionData.action === 'open_app') {
    const query = `${actionData.appName || ''} ${actionData.packageName || ''} ${actionData.target || ''}`
      .toLowerCase()
      .trim();

    if (query.includes('lampu suluh') || query.includes('flashlight') || query.includes('torch')) {
      return executeDeviceAction({ ...actionData, action: 'flashlight_on' }, onOpenAssistant);
    }
    if (query.includes('bluetooth')) {
      return executeDeviceAction({ ...actionData, action: 'bluetooth' }, onOpenAssistant);
    }
    if (query.includes('wifi') || query.includes('wi-fi')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'wifi' },
        onOpenAssistant
      );
    }
    if (query.includes('hotspot') || query.includes('tether')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'hotspot' },
        onOpenAssistant
      );
    }
    if (query.includes('lokasi') || query.includes('gps') || query.includes('location')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'location' },
        onOpenAssistant
      );
    }
    if (query.includes('bateri') || query.includes('battery')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'battery' },
        onOpenAssistant
      );
    }
    if (query.includes('bunyi') || query.includes('sound') || query.includes('volume')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'sound' },
        onOpenAssistant
      );
    }
    if (query.includes('paparan') || query.includes('display') || query.includes('kecerahan')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'display' },
        onOpenAssistant
      );
    }
    if (query.includes('pesawat') || query.includes('airplane')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'airplane' },
        onOpenAssistant
      );
    }
    if (query.includes('storan') || query.includes('storage')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'storage' },
        onOpenAssistant
      );
    }
    if (query.includes('notifikasi') || query.includes('notification')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'notifications' },
        onOpenAssistant
      );
    }
    if (query.includes('tetapan') || query.includes('settings')) {
      return executeDeviceAction(
        { ...actionData, action: 'open_settings', settingKey: 'general' },
        onOpenAssistant
      );
    }

    const matched = KNOWN_APPS.find((app) =>
      app.keys.some((k) => query.includes(k))
    );

    if (matched) {
      if (bridge?.launchApp && !matched.intentUri.startsWith('tel:') && !matched.intentUri.startsWith('sms:')) {
        if (matched.packageName === 'android.media.action.IMAGE_CAPTURE' || matched.packageName === 'android.intent.action.SHOW_ALARMS') {
          if (bridge.openSetting) {
            const msg = bridge.openSetting(matched.packageName, matched.label);
            return { ok: true, message: msg || `Membuka ${matched.label}...` };
          }
        } else {
          const msg = bridge.launchApp(matched.packageName, matched.label);
          return { ok: true, message: msg || `Membuka ${matched.label}...` };
        }
      }
      if (isAndroidDevice()) {
        triggerUriNavigation(matched.intentUri);
        return { ok: true, message: `Membuka ${matched.label} pada peranti Android...` };
      }
      if (matched.fallbackUrl) {
        triggerUriNavigation(matched.fallbackUrl);
        return { ok: true, message: `Membuka ${matched.label} (versi web)...` };
      }
      return {
        ok: false,
        message: `${matched.label} ialah aplikasi Android dan memerlukan peranti Android untuk dilancarkan.`,
      };
    }

    if (actionData.packageName && /^[a-zA-Z0-9._]+$/.test(actionData.packageName)) {
      if (bridge?.launchApp) {
        const msg = bridge.launchApp(actionData.packageName, actionData.appName || actionData.packageName);
        return { ok: true, message: msg || `Melancarkan ${actionData.appName || actionData.packageName}...` };
      }
      if (isAndroidDevice()) {
        triggerUriNavigation(`intent:#Intent;package=${actionData.packageName};end`);
        return { ok: true, message: `Melancarkan ${actionData.appName || actionData.packageName}...` };
      }
    }

    return {
      ok: false,
      message: `Aplikasi "${actionData.appName || actionData.target || 'tersebut'}" memerlukan peranti Android untuk dilancarkan secara terus.`,
    };
  }

  return { ok: false, message: 'Tindakan peranti tidak dikenali.' };
}

export const QUICK_DEVICE_CONTROLS: Array<{
  id: string;
  label: string;
  action: DeviceActionData;
}> = [
  {
    id: 'torch_on',
    label: 'Hidupkan Lampu Suluh',
    action: { action: 'flashlight_on', label: 'Hidupkan Lampu Suluh', appName: 'Lampu Suluh' },
  },
  {
    id: 'bt',
    label: 'Bluetooth',
    action: { action: 'bluetooth', label: 'Buka Bluetooth', settingKey: 'bluetooth' },
  },
  {
    id: 'wifi',
    label: 'Wi-Fi',
    action: { action: 'open_settings', label: 'Buka Wi-Fi', settingKey: 'wifi' },
  },
  {
    id: 'hotspot',
    label: 'Hotspot',
    action: { action: 'open_settings', label: 'Buka Hotspot', settingKey: 'hotspot' },
  },
  {
    id: 'location',
    label: 'Lokasi (GPS)',
    action: { action: 'open_settings', label: 'Buka Lokasi', settingKey: 'location' },
  },
  {
    id: 'sound',
    label: 'Bunyi',
    action: { action: 'open_settings', label: 'Buka Tetapan Bunyi', settingKey: 'sound' },
  },
  {
    id: 'display',
    label: 'Paparan',
    action: { action: 'open_settings', label: 'Buka Tetapan Paparan', settingKey: 'display' },
  },
  {
    id: 'battery',
    label: 'Bateri',
    action: { action: 'open_settings', label: 'Buka Tetapan Bateri', settingKey: 'battery' },
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    action: { action: 'open_app', label: 'Buka WhatsApp', appName: 'WhatsApp' },
  },
  {
    id: 'youtube',
    label: 'YouTube',
    action: { action: 'open_app', label: 'Buka YouTube', appName: 'YouTube' },
  },
  {
    id: 'waze',
    label: 'Waze',
    action: { action: 'open_app', label: 'Buka Waze', appName: 'Waze' },
  },
  {
    id: 'maps',
    label: 'Google Maps',
    action: { action: 'maps', label: 'Buka Maps', target: 'Kuala Lumpur' },
  },
  {
    id: 'camera',
    label: 'Kamera',
    action: { action: 'open_app', label: 'Buka Kamera', appName: 'Kamera' },
  },
  {
    id: 'calculator',
    label: 'Kalkulator',
    action: { action: 'open_app', label: 'Buka Kalkulator', appName: 'Kalkulator' },
  },
  {
    id: 'settings',
    label: 'Tetapan',
    action: { action: 'open_settings', label: 'Buka Tetapan', settingKey: 'general' },
  },
];
