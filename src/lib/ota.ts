// Otomatik güncelleme (APK yeniden kurulmadan). CI her yayında web paketini (zip) Supabase Storage'a
// koyar ve web.json'u günceller. Uygulama açılınca ve öne gelince kontrol eder, arka planda indirir;
// paket kullanıcı uygulamadan çıkınca (arka plana alınca) devreye girer. Açılışın ilk saniyelerinde
// inerse hemen uygulanır. Paket bozuksa eklenti 15 sn içinde eski sürüme döner.
// Yeni paket daha yeni bir APK gerektiriyorsa (min_native) indirilmez; o zaman "Yeni sürüm" şeridi APK'yı önerir.
import { App } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { isNative, onResume } from './native';
import { currentVersion } from './update';

interface WebInfo {
  version: number;
  url: string;
  checksum?: string;
  min_native: number;
}

const startedAt = Date.now();
let busy = false;
let ready: string | null = null; // indirilmiş ve sırada bekleyen sürüm

async function check() {
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  if (!base || !currentVersion || busy) return;
  busy = true;
  try {
    const r = await fetch(`${base}/storage/v1/object/public/app/web.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const j = (await r.json()) as WebInfo;
    if (!(j.version > currentVersion) || ready === String(j.version)) return;
    const native = Number((await App.getInfo()).build) || 0;
    if (native < (j.min_native ?? 0)) return;
    const b = await CapacitorUpdater.download({ url: j.url, version: String(j.version), ...(j.checksum ? { checksum: j.checksum } : {}) });
    ready = String(j.version);
    if (Date.now() - startedAt < 6000) await CapacitorUpdater.set({ id: b.id }); // daha yeni açıldı: hemen geç
    else await CapacitorUpdater.next({ id: b.id }); // kullanıcı uygulamadan çıkınca geçer
  } catch (e) {
    console.warn('güncelleme', e);
  } finally {
    busy = false;
  }
}

export function initOta() {
  if (!isNative) return;
  // bu paket sorunsuz açıldı (yoksa eklenti önceki sürüme döner)
  CapacitorUpdater.notifyAppReady().catch(() => {});
  check();
  onResume(check);
}
