import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCircle2, Clock, RotateCcw, UserPlus, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";
import { JENIS_LAPORAN_MAP, NAMA_BULAN } from "../lib/formSchemas";

async function triggerDeviceNotification(title, body) {
  try {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "granted") {
        new Notification(title, { body, icon: "/logo-pena-pds.png" });
      } else if (Notification.permission !== "denied") {
        const perm = await Notification.requestPermission();
        if (perm === "granted") {
          new Notification(title, { body, icon: "/logo-pena-pds.png" });
        }
      }
    }
  } catch {
    // Abaikan jika WebView membatasi Web Notification
  }
}

export default function NotificationBell({
  profile,
  activeRole,
  profiles,
  laporanList,
  onOpenLaporan,
  onOpenUsersTab,
  onRealtimeUpdate,
}) {
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(`pena_read_notif_${profile?.id}`) || "[]");
    } catch {
      return [];
    }
  });
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);
  useEffect(() => {
    if (!profile?.id) return undefined;

    const channel = supabase
      .channel("pena-realtime-notif")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "laporan_bulanan" },
        (payload) => {
          const row = payload.new;
          if (!row) return;

          if (payload.eventType === "INSERT" && row.status === "menunggu_koordinator") {
            if (["koordinator", "kabid", "superadmin"].includes(activeRole)) {
              toast.info(`Laporan baru masuk dari Kecamatan ${row.kecamatan}!`);
              triggerDeviceNotification("Laporan Baru Masuk • PENA PDS", `Kecamatan ${row.kecamatan} mengajukan laporan bulanan.`);
            }
          } else if (payload.eventType === "UPDATE") {
            if (row.status === "menunggu_kabid" && ["kabid", "superadmin"].includes(activeRole)) {
              toast.info(`Laporan Kec. ${row.kecamatan} telah diverifikasi Koordinator & menunggu TTD Kabid.`);
              triggerDeviceNotification("Menunggu Validasi Kabid", `Laporan Kec. ${row.kecamatan} siap disahkan.`);
            } else if (row.status === "disetujui_final" && row.penyuluh_id === profile.id) {
              toast.success(`Laporan Kec. ${row.kecamatan} telah SAH & ditandatangani Kabid! Siap cetak PDF SKP.`);
              triggerDeviceNotification("Laporan Sah (SKP Siap)", `Laporan Kec. ${row.kecamatan} telah disahkan Kabid.`);
            } else if (["revisi_koordinator", "revisi_kabid"].includes(row.status) && row.penyuluh_id === profile.id) {
              toast.warning(`Laporan Kec. ${row.kecamatan} dikembalikan untuk direvisi.`);
              triggerDeviceNotification("Perlu Revisi Laporan", `Catatan: ${row.catatan_revisi || "Periksa detail laporan"}`);
            }
          }

          if (onRealtimeUpdate) onRealtimeUpdate();
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "profiles" },
        (payload) => {
          const newUser = payload.new;
          if (newUser && newUser.aktif === false && ["kabid", "superadmin"].includes(activeRole)) {
            toast.info(`Pendaftaran akun penyuluh baru: ${newUser.nama_lengkap} menunggu aktivasi!`);
            triggerDeviceNotification("Aktivasi Akun Baru", `${newUser.nama_lengkap} mendaftar dan menunggu persetujuan.`);
          }
          if (onRealtimeUpdate) onRealtimeUpdate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.id, activeRole, onRealtimeUpdate]);
  const notifications = useMemo(() => {
    const items = [];

    if (["kabid", "superadmin"].includes(activeRole)) {
      profiles
        .filter((p) => p.aktif === false)
        .forEach((p) => {
          items.push({
            id: `user-pending-${p.id}`,
            type: "user",
            title: "Akun Baru Menunggu Aktivasi",
            desc: `${p.nama_lengkap} (NIP. ${p.nip || "-"}) mendaftar sebagai ${p.role.replace("_", " ")}.`,
            time: p.created_at || "",
            urgent: true,
            action: () => onOpenUsersTab(),
          });
        });
    }

    laporanList.forEach((lap) => {
      const schema = JENIS_LAPORAN_MAP[lap.jenis_laporan];
      const bln = NAMA_BULAN.find((b) => b.value === Number(lap.bulan))?.label || lap.bulan;
      const penyuluh = profiles.find((p) => p.id === lap.penyuluh_id);
      const labelLap = `${schema?.label || lap.jenis_laporan} (${bln} ${lap.tahun} • ${lap.kecamatan})`;

      if (activeRole === "koordinator" && lap.status === "menunggu_koordinator") {
        items.push({
          id: `lap-koor-${lap.id}-${lap.updated_at}`,
          type: "pending",
          title: "Perlu Verifikasi Tahap 1 (Koordinator)",
          desc: `${penyuluh?.nama_lengkap || "Penyuluh"} mengajukan ${labelLap}.`,
          time: lap.updated_at,
          urgent: true,
          action: () => onOpenLaporan(lap),
        });
      }

      if (["kabid", "superadmin"].includes(activeRole) && ["menunggu_kabid", "menunggu_koordinator"].includes(lap.status)) {
        items.push({
          id: `lap-kabid-${lap.id}-${lap.updated_at}`,
          type: "pending",
          title: lap.status === "menunggu_kabid" ? "Menunggu Validasi Final & TTD Kabid" : "Laporan Masuk (Belum Diverifikasi Koor)",
          desc: `${labelLap} — oleh ${penyuluh?.nama_lengkap || "-"}.`,
          time: lap.updated_at,
          urgent: true,
          action: () => onOpenLaporan(lap),
        });
      }

      if (["penyuluh", "penyuluh_staf", "superadmin"].includes(activeRole) && lap.penyuluh_id === profile.id) {
        if (["revisi_koordinator", "revisi_kabid"].includes(lap.status)) {
          items.push({
            id: `lap-rev-${lap.id}-${lap.updated_at}`,
            type: "revisi",
            title: "Laporan Dikembalikan (Perlu Revisi)",
            desc: `${labelLap}. Catatan: "${lap.catatan_revisi || "Periksa kembali data"}"`,
            time: lap.updated_at,
            urgent: true,
            action: () => onOpenLaporan(lap),
          });
        } else if (lap.status === "disetujui_final") {
          items.push({
            id: `lap-sah-${lap.id}-${lap.tgl_validasi_kabid || lap.updated_at}`,
            type: "sah",
            title: "Laporan SAH & Ditandatangani Kabid",
            desc: `${labelLap} siap dicetak sebagai bukti dukung SKP.`,
            time: lap.tgl_validasi_kabid || lap.updated_at,
            urgent: false,
            action: () => onOpenLaporan(lap),
          });
        }
      }
    });

    return items.sort((a, b) => String(b.time).localeCompare(String(a.time)));
  }, [activeRole, profiles, laporanList, profile?.id, onOpenLaporan, onOpenUsersTab]);
  const unreadCount = notifications.filter((n) => !readIds.includes(n.id)).length;

  const markAllRead = () => {
    const allIds = notifications.map((n) => n.id);
    setReadIds(allIds);
    localStorage.setItem(`pena_read_notif_${profile?.id}`, JSON.stringify(allIds));
  };

  const handleItemClick = (item) => {
    if (!readIds.includes(item.id)) {
      const next = [...readIds, item.id];
      setReadIds(next);
      localStorage.setItem(`pena_read_notif_${profile?.id}`, JSON.stringify(next));
    }
    setOpen(false);
    item.action();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
            Notification.requestPermission().catch(() => {});
          }
        }}
        title="Notifikasi Sistem"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
      >
        <Bell className="h-4 w-4 text-[#0369A1]" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 tabular-nums text-[10px] font-extrabold text-white shadow-xs">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="animate-modal-panel fixed inset-x-3 top-28 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-4 py-3">
            <div>
              <p className="text-xs font-extrabold text-slate-900">Notifikasi PENA PDS</p>
              <p className="text-[11px] text-slate-500">
                {unreadCount > 0 ? `${unreadCount} pemberitahuan belum dibaca` : "Semua pemberitahuan sudah dibaca"}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-[11px] font-bold text-[#0369A1] hover:underline"
              >
                Tandai dibaca
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {!notifications.length ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Belum ada pemberitahuan baru saat ini.
              </div>
            ) : (
              notifications.map((item) => {
                const isUnread = !readIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-sky-50/70 ${
                      isUnread ? "bg-sky-50/40" : "bg-white"
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {item.type === "user" && <UserPlus className="h-4 w-4 text-purple-600" />}
                      {item.type === "pending" && <Clock className="h-4 w-4 text-amber-500" />}
                      {item.type === "revisi" && <RotateCcw className="h-4 w-4 text-rose-600" />}
                      {item.type === "sah" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-extrabold text-slate-900">{item.title}</p>
                        {isUnread && <span className="h-2 w-2 shrink-0 rounded-full bg-rose-600" />}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600">{item.desc}</p>
                    </div>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
