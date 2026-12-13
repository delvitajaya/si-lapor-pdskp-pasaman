import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { DownloadCloud, Sparkles, X } from "lucide-react";
import { APP_VERSION, GITHUB_REPO } from "../lib/appVersion";

function isNewerVersion(latest, current) {
  const a = String(latest).replace(/^v/i, "").split(".").map(Number);
  const b = String(current).replace(/^v/i, "").split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const numA = a[i] || 0;
    const numB = b[i] || 0;
    if (numA > numB) return true;
    if (numA < numB) return false;
  }
  return false;
}

export default function AppUpdateBanner() {
  const [updateInfo, setUpdateInfo] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;

    const checkLatestRelease = () => {
      const apiUrl = `https://github.com{GITHUB_REPO}/releases/latest?t=${Date.now()}`;
      fetch(apiUrl, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data?.tag_name) return;
          const latestVer = data.tag_name.replace(/^v/i, "");
          const apkAsset = (data.assets || []).find((a) => a.name.endsWith(".apk"));
          if (apkAsset && isNewerVersion(latestVer, APP_VERSION)) {
            setDismissed(false);
            setUpdateInfo({
              version: latestVer,
              notes: data.body || "Pembaruan fitur dan peningkatan performa sistem.",
              downloadUrl: apkAsset.browser_download_url,
            });
          }
        })
        .catch(() => {});
    };

    checkLatestRelease();
    const onVisible = () => {
      if (document.visibilityState === "visible") checkLatestRelease();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  if (!updateInfo || dismissed) return null;

  return (
    <div className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="animate-modal-panel w-full max-w-md rounded-3xl border border-sky-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-[#0369A1]">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#0369A1]">
                Pembaruan Tersedia
              </span>
              <h3 className="mt-1 text-base font-extrabold text-slate-900">
                PENA PDS Versi {updateInfo.version}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Versi aplikasi Anda saat ini (<b>v{APP_VERSION}</b>) sudah memiliki pembaruan resmi. Silakan unduh dan pasang versi terbaru agar semua fitur berjalan optimal:
        </p>

        <div className="mt-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-700">
          <p className="font-bold text-slate-900">Catatan Pembaruan:</p>
          <p className="mt-0.5 whitespace-pre-line">{updateInfo.notes}</p>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="flex-1 rounded-xl border border-slate-300 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Nanti Saja
          </button>
          <a
            href={updateInfo.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-2 items-center justify-center gap-2 rounded-xl bg-[#0369A1] px-4 py-2.5 text-xs font-extrabold text-white shadow-md hover:bg-[#0284C7]"
          >
            <DownloadCloud className="h-4 w-4" /> Unduh &amp; Update APK
          </a>
        </div>
      </div>
    </div>
  );
}
