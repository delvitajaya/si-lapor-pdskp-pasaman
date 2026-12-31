import { NAGARI_PER_KECAMATAN, cocokkanNagari } from "../lib/daftarNagari";
import { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { Plus, Trash2, Upload, Send, CheckCircle2, RotateCcw, FileDown, X, Save, FileSpreadsheet, CopyCheck, AlertTriangle, ChevronLeft, ChevronRight, Wand2, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";
import { JENIS_LAPORAN_MAP, KECAMATAN_PASAMAN, NAMA_BULAN, STATUS_LABELS } from "../lib/formSchemas";
import { generateSkpPdf } from "../lib/pdfSkpGenerator";
import { addToOfflineQueue } from "../lib/offlineQueue";
import { downloadFileUniversal } from "../lib/nativeDownload";

const formatBadgeSatuan = (col, val) => {
  if (val === "" || val === undefined || val === null) return "";
  const n = Number(val);
  if (Number.isNaN(n)) return "";
  const s = n.toLocaleString("id-ID");
  if (col.format === "ton_bln") {
    const ton = (n / 1000).toLocaleString("id-ID", { maximumFractionDigits: 3 });
    return `${s} kg/bln (${ton} Ton/bln)`;
  }
  if (col.format === "kg_bln") return `${s} kg/bln`;
  if (col.format === "kg_bln_cap") return `${s} Kg/bln`;
  if (col.format === "kg") return `${s} Kg`;
  if (col.format === "orang") return `${s} Orang`;
  if (col.format === "ekor") return `${s} Ekor/Bln`;
  if (col.format === "rp_ekor") return `Rp ${s},-/Ekor`;
  if (col.format === "rp_plain") return `Rp ${s}`;
  if (col.format === "rp_kg_nospace") return `Rp ${s},-/kg`;
  if (col.format === "rp_kg_space") return `Rp ${s},- /kg`;
  return "";
};

const normalizeKomoditasPasar = (rawVal, options = []) => {
  const rawStr = String(rawVal ?? "").trim();
  if (!rawStr) return "";
  const lower = rawStr.toLowerCase();

  const exact = options.find((o) => o.toLowerCase() === lower);
  if (exact) return exact;

  if (/(tawar|kolam|sungai|danau|empang|tambak|budidaya)/i.test(lower)) {
    return options.find((o) => o.toLowerCase().includes("tawar")) || "Ikan Air Tawar";
  }
  if (/(kering|asin|salai|asap|jemur|teri kering)/i.test(lower)) {
    return options.find((o) => o.toLowerCase().includes("kering")) || "Ikan Kering";
  }
  if (/(laut|samudra|pantai|pesisir|bahari)/i.test(lower)) {
    return options.find((o) => o.toLowerCase().includes("laut")) || "Ikan Laut";
  }

  return "";
};
function MultiSelectIkanCell({ value, options = [], onChange }) {
  const [open, setOpen] = useState(false);
  const selectedList = String(value || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const toggleItem = (opt) => {
    const exists = selectedList.some((x) => x.toLowerCase() === opt.toLowerCase());
    const next = exists
      ? selectedList.filter((x) => x.toLowerCase() !== opt.toLowerCase())
      : [...selectedList, opt];
    onChange(next.join(", "));
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-8 w-full flex-wrap items-center justify-between gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-left text-[12px] hover:border-[#0284C7]"
      >
        {selectedList.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {selectedList.map((item) => (
              <span
                key={item}
                className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[11px] font-bold text-[#0369A1]"
              >
                {item}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-slate-400">-- Pilih Jenis Ikan (Bisa Banyak) --</span>
        )}
        <span className="ml-auto shrink-0 text-[10px] font-bold text-[#0369A1]">
          {open ? "Tutup" : "Pilih ▼"}
        </span>
      </button>

      {open && (
        <div className="fixed inset-x-4 top-24 z-50 max-h-72 overflow-y-auto rounded-2xl border border-sky-300 bg-white p-2.5 shadow-2xl md:absolute md:inset-x-auto md:left-0 md:top-full md:mt-1 md:w-72">
          <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
            <span className="text-[11px] font-extrabold text-[#0369A1]">
              Pilih Jenis Ikan ({selectedList.length} dipilih)
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-[#0369A1] px-2.5 py-0.5 text-[11px] font-bold text-white"
            >
              Selesai
            </button>
          </div>
          <div className="space-y-1">
            {options.map((opt) => {
              const checked = selectedList.some((x) => x.toLowerCase() === opt.toLowerCase());
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggleItem(opt)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    checked ? "bg-sky-50 font-bold text-[#0369A1]" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span>{opt}</span>
                  {checked && <Check className="h-3.5 w-3.5 text-[#0369A1]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
function SelectCustomIkanCell({ value, options = [], onChange }) {
  const strVal = String(value ?? "");
  const isCustomInit = strVal !== "" && !options.some((o) => o.toLowerCase() === strVal.toLowerCase());
  const [customMode, setCustomMode] = useState(isCustomInit);

  return (
    <div className="space-y-1">
      <select
        value={customMode ? "__CUSTOM__" : strVal}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "__CUSTOM__") {
            setCustomMode(true);
            onChange("");
          } else {
            setCustomMode(false);
            onChange(v);
          }
        }}
        className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-[13px] font-semibold focus:border-[#0284C7] focus:outline-none"
      >
        <option value="">-- Pilih Jenis Ikan --</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
        <option value="__CUSTOM__">+ Ketik Nama Ikan Kustom...</option>
      </select>
      {customMode && (
        <input
          type="text"
          placeholder="Ketik nama ikan kustom..."
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-2 text-[13px] font-semibold text-slate-900 focus:border-[#0284C7] focus:bg-white focus:outline-none"
        />
      )}
    </div>
  );
}

export default function LaporanFormModal({ open, onClose, profile, profiles, existingLaporan, onSaved, onOpenTtd }) {
  const [jenis, setJenis] = useState("pengolahan_ikan");
  const [bulan, setBulan] = useState(new Date().getMonth() + 1);
  const [tahun, setTahun] = useState(new Date().getFullYear());
  const [kecamatan, setKecamatan] = useState(profile?.kecamatan_binaan?.at(0) || KECAMATAN_PASAMAN.at(0));
  const [rows, setRows] = useState([{}]);
  const [prevRows, setPrevRows] = useState([]);
  const [prevPeriodLabel, setPrevPeriodLabel] = useState("");
  const [faktaChecked, setFaktaChecked] = useState(false);
  const [catatanRevisi, setCatatanRevisi] = useState("");
  const [loading, setLoading] = useState(false);
  const tableScrollRef = useRef(null);
  const adaPerubahanRef = useRef(false); // true jika ada isian yang belum disimpan

  const scrollTableBy = (offset) => {
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  const schema = JENIS_LAPORAN_MAP[jenis] || JENIS_LAPORAN_MAP.pengolahan_ikan;
  const isEdit = Boolean(existingLaporan);
  const status = existingLaporan?.status || "draft";

  const canPenyuluhEdit =
    ["penyuluh", "penyuluh_staf", "superadmin"].includes(profile.role) &&
    (!existingLaporan || ["draft", "revisi_koordinator", "revisi_kabid"].includes(status));

  const canKoordinatorVerify =
    ["koordinator", "superadmin"].includes(profile.role) && existingLaporan && status === "menunggu_koordinator";

  const canKabidVerify =
    ["kabid", "superadmin"].includes(profile.role) && existingLaporan && ["menunggu_kabid", "menunggu_koordinator"].includes(status);
  useEffect(() => {
    if (!open) return;
    setFaktaChecked(false);
    adaPerubahanRef.current = false;
    if (existingLaporan) {
      setJenis(existingLaporan.jenis_laporan);
      setBulan(existingLaporan.bulan);
      setTahun(existingLaporan.tahun);
      setKecamatan(existingLaporan.kecamatan);
      setCatatanRevisi(existingLaporan.catatan_revisi || "");
      supabase
        .from("laporan_items")
        .select("*")
        .eq("laporan_id", existingLaporan.id)
        .order("urutan", { ascending: true })
        .then(({ data }) => {
          const loaded = data && data.length ? data.map((d) => d.data_json) : [{}];
          const sc = JENIS_LAPORAN_MAP[existingLaporan.jenis_laporan];
          if (sc?.fixedJenisIkan) {
            setRows(sc.fixedJenisIkan.map((ikan, i) => ({ ...(loaded[i] || {}), jenis_ikan: ikan })));
          } else {
            setRows(loaded);
          }
        });
    } else {
      setJenis("pengolahan_ikan");
      setBulan(new Date().getMonth() + 1);
      setTahun(new Date().getFullYear());
      setKecamatan(profile?.kecamatan_binaan?.at(0) || KECAMATAN_PASAMAN.at(0));
      setRows([{}]);
      setCatatanRevisi("");
    }
  }, [open, existingLaporan]);

  useEffect(() => {
    if (!open) return;
    let query = supabase
      .from("laporan_bulanan")
      .select("id, bulan, tahun")
      .eq("jenis_laporan", jenis)
      .eq("kecamatan", kecamatan)
      .order("tahun", { ascending: false })
      .order("bulan", { ascending: false })
      .limit(3);

    if (existingLaporan?.id) {
      query = query.neq("id", existingLaporan.id);
    }

    query.then(async ({ data: laps }) => {
      const targetLap = (laps || []).find(
        (l) => l.tahun < Number(tahun) || (l.tahun === Number(tahun) && l.bulan < Number(bulan))
      );
      if (!targetLap) {
        setPrevRows([]);
        setPrevPeriodLabel("");
        return;
      }
      const blnName = NAMA_BULAN.find((b) => b.value === Number(targetLap.bulan))?.label || targetLap.bulan;
      setPrevPeriodLabel(`${blnName} ${targetLap.tahun}`);
      const { data: items } = await supabase
        .from("laporan_items")
        .select("data_json")
        .eq("laporan_id", targetLap.id)
        .order("urutan", { ascending: true });
      setPrevRows((items || []).map((x) => x.data_json));
    });
  }, [open, jenis, kecamatan, bulan, tahun, existingLaporan]);

  if (!open) return null;
  const similarityPct = (() => {
    const cleanCur = rows.filter((r) =>
      schema.columns
        .filter((c) => c.type !== "computed_sum" && !c.fixed)
        .some((c) => String(r[c.key] ?? "").trim() !== "")
    );
    if (!cleanCur.length || !prevRows.length) return 0;
    const prevSet = new Set(
      prevRows.map((pr) =>
        schema.columns
          .filter((c) => c.type !== "computed_sum")
          .map((c) => String(pr[c.key] ?? "").trim().toLowerCase())
          .join("|")
      )
    );
    let exactMatch = 0;
    cleanCur.forEach((cr) => {
      const sig = schema.columns
        .filter((c) => c.type !== "computed_sum")
        .map((c) => String(cr[c.key] ?? "").trim().toLowerCase())
        .join("|");
      if (prevSet.has(sig)) exactMatch += 1;
    });
    return Math.round((exactMatch / cleanCur.length) * 100);
  })();

  const makeEmptyRow = (targetSchema = schema) => {
    const row = {};
    if (targetSchema.columns.some((c) => c.key === "ppl_nagari") && profile?.nama_lengkap) {
      row.ppl_nagari = profile.nama_lengkap;
    }
    return row;
  };

  // Dropdown nagari mengikuti kecamatan laporan
  const PILIHAN_NAGARI = (rIdx, key, nilai) => {
    const daftar = NAGARI_PER_KECAMATAN[kecamatan] || [];
    const terpilih = cocokkanNagari(kecamatan, nilai);
    return (
      <select
        value={String(terpilih)}
        onChange={(e) => updateCell(rIdx, key, e.target.value)}
        className="w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
      >
        <option value="">-- Pilih Nagari --</option>
        {/* isian lama yang tidak ada di daftar tetap ditampilkan */}
        {terpilih && !daftar.includes(terpilih) && <option value={terpilih}>{terpilih}</option>}
        {daftar.map((n) => (
          <option key={n} value={n}>Nagari {n}</option>
        ))}
      </select>
    );
  };

  const autoCorrectRowValues = (rowObj, targetSchema = schema) => {
    const fixedRow = { ...rowObj };
    targetSchema.columns.forEach((col) => {
      if (col.type === "computed_sum" || col.fixed) return;
      const curVal = fixedRow[col.key];
      const isEmpty = curVal === "" || curVal === undefined || curVal === null || String(curVal).trim() === "";

      if (col.type === "number") {
        if (isEmpty) {
          fixedRow[col.key] = "";
        } else if (/^\d+(\.\d{1,2})?$/.test(String(curVal).trim())) {
          fixedRow[col.key] = Number(curVal); // angka desimal seperti 2.5 tetap 2,5
        } else {
          const num = Number(
            String(curVal)
              .replace(/rp/gi, "")
              .replace(/kg\/bln/gi, "")
              .replace(/ton\/bln/gi, "")
              .replace(/\/kg/gi, "")
              .replace(/\/ekor/gi, "")
              .replace(/ekor/gi, "")
              .replace(/orang/gi, "")
              .replace(/\./g, "")
              .replace(/,/g, ".")
              .replace(/[^\d.-]/g, "")
          );
          fixedRow[col.key] = Number.isNaN(num) || num < 0 ? 0 : num;
        }
      } else if (col.type === "phone") {
        if (isEmpty) {
          fixedRow[col.key] = "-";
        } else {
          const digits = String(curVal).replace(/[^\d+]/g, "");
          fixedRow[col.key] = /^8\d{7,}$/.test(digits) ? `0${digits}` : digits || String(curVal).trim();
        }
      } else if (col.key === "kelompok_komoditas") {
        if (isEmpty) {
          fixedRow[col.key] = col.options?.[0] || "Ikan Air Tawar";
        } else {
          fixedRow[col.key] = normalizeKomoditasPasar(curVal, col.options) || "-";
        }
      } else if (col.key === "ppl_nagari") {
        fixedRow[col.key] = isEmpty ? profile?.nama_lengkap || "-" : String(curVal).trim();
      } else {
        fixedRow[col.key] = isEmpty ? "-" : String(curVal).trim();
      }
    });
    targetSchema.columns
      .filter((col) => col.type === "nagari")
      .forEach((col) => {
        fixedRow[col.key] = cocokkanNagari(kecamatan, fixedRow[col.key]);
      });
    return fixedRow;
  };

  const handleAutoFillEmptyCells = () => {
    adaPerubahanRef.current = true;
    setRows((prev) => prev.map((r) => autoCorrectRowValues(r, schema)));
    toast.success("Auto-Koreksi berhasil! Nilai, satuan & komoditas disesuaikan; kolom teks kosong diisi '-'.");
  };
  const handleCopyMasterOnly = () => {
    if (!prevRows.length) {
      toast.error("Belum ditemukan data laporan bulan sebelumnya.");
      return;
    }
    const masterOnly = prevRows.map((pr) => {
      const obj = {};
      schema.columns.forEach((col) => {
        if (col.type === "computed_sum") return;
        obj[col.key] = col.type === "number" ? "" : (pr[col.key] ?? "");
      });
      return obj;
    });
    if (adaPerubahanRef.current && !window.confirm("Isian yang sekarang akan diganti dengan data bulan lalu. Lanjutkan?")) return;
    adaPerubahanRef.current = true;
    setRows(masterOnly);
    toast.success(`Berhasil menyalin ${masterOnly.length} identitas dari ${prevPeriodLabel}. Silakan isi angka realisasi bulan ini!`);
  };

  const buildTemplateToken = () => {
    const cleanKec = String(kecamatan || "").replace(/\s+/g, "").toUpperCase();
    const colSig = schema.columns.map((c) => c.key).join(",");
    const rawSig = `${jenis}|${bulan}|${tahun}|${cleanKec}|${colSig}`;
    let hash = 0;
    for (let i = 0; i < rawSig.length; i += 1) {
      hash = (hash * 31 + rawSig.charCodeAt(i)) % 1048576;
    }
    const hexCode = hash.toString(16).toUpperCase().padStart(5, "0");
    return `PDSPKP-${tahun}-${String(bulan).padStart(2, "0")}-${cleanKec}-${hexCode}`;
  };

  const updateCell = (rIdx, key, val) => {
    adaPerubahanRef.current = true;
    setRows((prev) => prev.map((r, i) => (i === rIdx ? { ...r, [key]: val } : r)));
  };

  const addRow = () => {
    adaPerubahanRef.current = true;
    setRows((prev) => [...prev, makeEmptyRow()]);
  };

  const removeRow = (idx) => {
    // Tanya dulu jika baris yang akan dihapus sudah ada isinya
    const adaIsi = schema.columns.some(
      (c) => c.key !== "ppl_nagari" && c.type !== "computed_sum" && String(rows[idx]?.[c.key] ?? "").trim() !== ""
    );
    if (adaIsi && !window.confirm(`Yakin ingin menghapus Baris #${idx + 1}? Isinya akan hilang.`)) return;
    adaPerubahanRef.current = true;
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [makeEmptyRow()]));
  };

  const handleTutup = () => {
    if (
      adaPerubahanRef.current &&
      !window.confirm("Isian BELUM DISIMPAN dan akan hilang.\n\nTekan OK untuk tetap menutup, atau Batal untuk kembali mengisi.")
    ) {
      return;
    }
    onClose();
  };

  const handleDownloadTemplate = async () => {
    const token = buildTemplateToken();
    const blnLabel = NAMA_BULAN.find((b) => b.value === Number(bulan))?.label || bulan;
    const editableCols = schema.columns.filter((c) => c.type !== "computed_sum");
    const headerRow = ["NO", ...editableCols.map((c) => c.label)];

    const templateBodyRows = schema.fixedJenisIkan
      ? schema.fixedJenisIkan.map((ikan, idx) => [idx + 1, ikan, "", "", "", "", ""])
      : [
          [
            1,
            ...editableCols.map((col) => {
              if (col.key === "ppl_nagari") return profile?.nama_lengkap || "";
              if (col.type === "phone") return "081200000000";
              if (col.type === "number") return 0;
              if (col.type === "multiselect") return "Tongkol, Nila, Lele";
              if (col.type === "select" || col.type === "select_custom") return col.options?.[0] || "";
              return "";
            }),
          ],
        ];

    const ws = XLSX.utils.aoa_to_sheet([
      [`TEMPLATE RESMI BIDANG PDSPKP KABUPATEN PASAMAN — ${schema.label.toUpperCase()}`],
      [`PERIODE: ${blnLabel} ${tahun} | KECAMATAN: ${kecamatan} | KODE TIKET: ${token}`],
      ["(JANGAN MENGUBAH KODE TIKET DI ATAS — SILAKAN ISI DATA MULAI BARIS KE-6 DI BAWAH INI)"],
      [],
      headerRow,
      ...templateBodyRows,
    ]);

    editableCols.forEach((col, idx) => {
      if (col.type === "phone") {
        for (let r = 5; r <= 500; r += 1) {
          const cellAddr = XLSX.utils.encode_cell({ r, c: idx + 1 });
          if (!ws[cellAddr]) ws[cellAddr] = { t: "s", v: "" };
          ws[cellAddr].t = "s";
          ws[cellAddr].z = "@";
        }
      }
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data_Laporan");

    const secretWs = XLSX.utils.aoa_to_sheet([["TOKEN", token], ["PERIODE", `${bulan}-${tahun}`], ["KEC", kecamatan]]);
    XLSX.utils.book_append_sheet(wb, secretWs, "_PDSPKP_LOCK");
    wb.Workbook = {
      Sheets: [{ name: "Data_Laporan", Hidden: 0 }, { name: "_PDSPKP_LOCK", Hidden: 2 }],
    };

    const wbArray = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    await downloadFileUniversal(
      wbArray,
      `TEMPLATE_${jenis.toUpperCase()}_${kecamatan}_${blnLabel}_${tahun}_${token.slice(-5)}.xlsx`,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
  };
  const handleImportExcel = (e) => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target.result, { type: "binary" });
        const expectedToken = buildTemplateToken();

        const lockSheet = wb.Sheets["_PDSPKP_LOCK"];
        const lockMatrix = lockSheet ? XLSX.utils.sheet_to_json(lockSheet, { header: 1 }) : [];
        const hiddenToken = String(lockMatrix?.[0]?.[1] || "");

        const ws = wb.Sheets[wb.SheetNames.at(0)];
        const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: true });
        const topText = matrix.slice(0, 4).flat().join(" ");

        if (hiddenToken !== expectedToken || !topText.includes(expectedToken)) {
          toast.error("File Excel ditolak karena bukan dari Template resmi periode/kecamatan ini. Silakan klik '1. Unduh Template Excel' terlebih dahulu.");
          e.target.value = "";
          return;
        }

        let headerIdx = matrix.findIndex(
          (r) =>
            Array.isArray(r) &&
            r.some((cell) => String(cell ?? "").trim().toUpperCase() === "NO") &&
            r.filter((cell) => String(cell ?? "").trim() !== "").length >= 3
        );
        if (headerIdx === -1) headerIdx = 4;

        const headers = (matrix[headerIdx] || []).map((h) => String(h ?? "").trim().replace(/\s+/g, " "));
        const dataRows = matrix.slice(headerIdx + 1).filter((r) => {
          if (!Array.isArray(r) || !r.some((v) => String(v ?? "").trim() !== "")) return false;
          const rowJoined = r.join(" ").toLowerCase();
          return !rowJoined.startsWith("total") && !rowJoined.includes("jumlah total");
        });

        if (!dataRows.length) {
          toast.error("Baris data masih kosong pada file Excel Anda.");
          e.target.value = "";
          return;
        }
        const editableCols = schema.columns.filter((c) => c.type !== "computed_sum");
        const mapped = dataRows.map((arrRow, rIdx) => {
          const obj = {};
          editableCols.forEach((col, eIdx) => {
            if (col.fixed && schema.fixedJenisIkan) {
              obj[col.key] = schema.fixedJenisIkan[rIdx] ?? String(arrRow[1] ?? "").trim();
              return;
            }
            const targetFull = col.label.trim().toLowerCase().replace(/\s+/g, " ");
            let colPos = headers.findIndex((h) => h.toLowerCase() === targetFull);
            if (colPos === -1) {
              colPos = headers.findIndex((h) => h.toLowerCase().includes(targetFull) || (targetFull.includes(h.toLowerCase()) && h.length > 2));
            }
            if (colPos === -1 && headers[eIdx + 1]) {
              colPos = eIdx + 1;
            }

            let val = colPos !== -1 ? (arrRow[colPos] ?? "") : "";
            if (col.type === "phone") {
              const digits = String(val).replace(/[^\d+]/g, "");
              val = /^8\d{7,}$/.test(digits) ? `0${digits}` : digits || String(val).trim();
            } else if (col.type === "number") {
              if ((typeof val === "number" && !Number.isNaN(val)) || /s\/d|\d\s*-\s*\d/i.test(String(val))) {
                val = val;
              } else {
                const cleaned = String(val)
                  .replace(/rp/gi, "")
                  .replace(/kg\/bln/gi, "")
                  .replace(/ton\/bln/gi, "")
                  .replace(/\/kg/gi, "")
                  .replace(/\./g, "")
                  .replace(/,/g, ".")
                  .replace(/[^\d.-]/g, "");
                val = cleaned === "" ? "" : Number(cleaned) || 0;
              }
            } else if (col.type === "multiselect") {
              const parts = String(val ?? "")
                .split(/[,;/]+/)
                .map((p) => p.trim())
                .filter(Boolean);
              const matched = parts.map((p) => {
                const found = (col.options || []).find((o) => o.toLowerCase() === p.toLowerCase());
                return found || p;
              });
              val = [...new Set(matched)].join(", ");
            } else if (col.type === "select" || col.type === "select_custom") {
              const rawStr = String(val ?? "").trim();
              const lower = rawStr.toLowerCase();
              const exact = (col.options || []).find((o) => o.toLowerCase() === lower);
              if (exact) {
                val = exact;
              } else if (col.key === "kelompok_komoditas") {
                val = normalizeKomoditasPasar(rawStr, col.options);
              } else if (col.type === "select_custom") {
                val = rawStr;
              } else {
                const partial = (col.options || []).find(
                  (o) => lower !== "" && (o.toLowerCase().includes(lower) || lower.includes(o.toLowerCase()))
                );
                val = partial || "";
              }
            } else {
              val = String(val ?? "").trim();
              if (col.key === "ppl_nagari" && !val && profile?.nama_lengkap) {
                val = profile.nama_lengkap;
              }
            }
            obj[col.key] = val;
          });
          return obj;
        });

        const finalMapped = schema.fixedJenisIkan
          ? schema.fixedJenisIkan.map((ikan, idx) => ({ ...(mapped[idx] || {}), jenis_ikan: ikan }))
          : mapped;

        adaPerubahanRef.current = true;
        setRows(finalMapped);
        toast.success(`Format Excel sesuai! Berhasil memasukkan ${finalMapped.length} baris data.`);
      } catch (err) {
        toast.error("Gagal membaca file Excel: " + (err?.message || "Gunakan Template Excel resmi bulan ini."));
      }
      e.target.value = "";
    };
    reader.readAsBinaryString(file);
  };
  const saveLaporan = async (nextStatus) => {
    const nonEmptyRaw = schema.fixedJenisIkan
      ? rows.map((r, i) => ({ ...r, jenis_ikan: schema.fixedJenisIkan[i] }))
      : rows.filter((r) =>
          schema.columns
            .filter((c) => c.key !== "ppl_nagari" && c.type !== "computed_sum")
            .some((c) => String(r[c.key] ?? "").trim() !== "")
        );

    if (!nonEmptyRaw.length) {
      toast.error("Isi minimal 1 baris data sebelum menyimpan.");
      return;
    }

    // Kolom angka tidak boleh berisi rentang seperti "6.000 s/d 11.000"
    const barisRentang = nonEmptyRaw.findIndex((r) =>
      schema.columns.some((c) => c.type === "number" && /s\/d|\d\s*-\s*\d/i.test(String(r[c.key] ?? "")))
    );
    if (barisRentang !== -1) {
      toast.error(`Baris ke-${barisRentang + 1}: kolom angka harus diisi satu angka saja, bukan rentang.`);
      return;
    }

    const validRows = nonEmptyRaw.map((r) => autoCorrectRowValues(r, schema));
    setRows(validRows);

    if (nextStatus === "menunggu_koordinator") {
      for (let i = 0; i < validRows.length; i += 1) {
        const missingCol = schema.columns.find(
          (col) => col.required && (!validRows[i][col.key] || validRows[i][col.key] === "-")
        );
        if (missingCol) {
          toast.error(`Baris ke-${i + 1}: Kolom "${missingCol.label}" wajib diisi nama aslinya sebelum diajukan!`);
          return;
        }
      }
      if (!profile.koordinator_id && profile.role !== "superadmin") {
        toast.error("Akun Anda belum dihubungkan ke Koordinator Penyuluh oleh Admin Bidang.");
        return;
      }
      if (!faktaChecked) {
        toast.error("Centang pernyataan kebenaran data lapangan terlebih dahulu sebelum mengajukan!");
        return;
      }
    }

    // Peringatan jika semua angka sama persis dengan bulan lalu
    const kolomAngka = schema.columns.filter((c) => c.type === "number");
    if (nextStatus === "menunggu_koordinator" && kolomAngka.length && prevRows.length) {
      const sidik = (list) =>
        list
          .map((r) => kolomAngka.map((c) => Number(r[c.key]) || 0).join("|"))
          .sort()
          .join(";");
      if (
        sidik(validRows) === sidik(prevRows) &&
        !window.confirm("Semua angka SAMA PERSIS dengan bulan lalu. Yakin ini data bulan ini?")
      ) {
        return;
      }
    }

    if (!navigator.onLine) {
      addToOfflineQueue({
        laporanId: existingLaporan?.id || null,
        jenis,
        bulan: Number(bulan),
        tahun: Number(tahun),
        kecamatan,
        nextStatus,
        penyuluh_id: existingLaporan?.penyuluh_id || profile.id,
        koordinator_id: existingLaporan?.koordinator_id || profile.koordinator_id || null,
        rows: validRows,
      });
      toast.info(
        "Sinyal internet tidak tersedia. Laporan disimpan sementara di HP dan akan otomatis terkirim saat sinyal kembali!"
      );
      onSaved();
      onClose();
      return;
    }

    setLoading(true);
    try {
      let lapId = existingLaporan?.id;
      let urutanLama = 0;
      const payload = {
        penyuluh_id: existingLaporan?.penyuluh_id || profile.id,
        koordinator_id: existingLaporan?.koordinator_id || profile.koordinator_id || null,
        jenis_laporan: jenis,
        bulan: Number(bulan),
        tahun: Number(tahun),
        kecamatan,
        status: nextStatus,
        catatan_revisi: nextStatus === "menunggu_koordinator" ? null : catatanRevisi,
        updated_at: new Date().toISOString(),
      };

      if (lapId) {
        const { error } = await supabase.from("laporan_bulanan").update(payload).eq("id", lapId);
        if (error) throw error;
        const { data: lama, error: errLama } = await supabase
          .from("laporan_items")
          .select("urutan")
          .eq("laporan_id", lapId);
        if (errLama) throw errLama;
        urutanLama = Math.max(0, ...(lama || []).map((x) => Number(x.urutan) || 0));
      } else {
        const { data: ins, error } = await supabase.from("laporan_bulanan").insert(payload).select().single();
        if (error) throw error;
        lapId = ins.id;
      }

      const itemsToInsert = validRows.map((r, i) => ({
        laporan_id: lapId,
        urutan: urutanLama + i + 1,
        data_json: r,
      }));
      // Kirim isi baru dulu, baru hapus yang lama, agar data tidak hilang
      const { error: itemErr } = await supabase.from("laporan_items").insert(itemsToInsert);
      if (itemErr) throw itemErr;
      if (urutanLama > 0) {
        const { error: hapusErr } = await supabase
          .from("laporan_items")
          .delete()
          .eq("laporan_id", lapId)
          .lte("urutan", urutanLama);
        if (hapusErr) throw hapusErr;
      }

      toast.success(
        nextStatus === "menunggu_koordinator"
          ? "Laporan diajukan ke Koordinator Penyuluh!"
          : "Laporan disimpan, BELUM dikirim ke Koordinator."
      );
      onSaved();
      onClose();
    } catch (err) {
      toast.error("Gagal menyimpan: " + err.message);
    } finally {
      setLoading(false);
    }
  };
  const handleVerifikasi = async (actionType) => {
    setLoading(true);
    try {
      if (actionType === "approve_koor") {
        const { error } = await supabase
          .from("laporan_bulanan")
          .update({
            status: "menunggu_kabid",
            tgl_validasi_koordinator: new Date().toISOString(),
            catatan_revisi: null,
          })
          .eq("id", existingLaporan.id);
        if (error) throw error;
        toast.success("Laporan disetujui Koordinator! Diteruskan ke Kepala Bidang.");
      } else if (actionType === "revisi_koor" || actionType === "revisi_kabid") {
        if (!catatanRevisi.trim()) {
          toast.error("Tuliskan catatan revisi agar penyuluh tahu bagian yang harus diperbaiki.");
          setLoading(false);
          return;
        }
        const { error } = await supabase
          .from("laporan_bulanan")
          .update({
            status: actionType === "revisi_koor" ? "revisi_koordinator" : "revisi_kabid",
            catatan_revisi: catatanRevisi.trim(),
          })
          .eq("id", existingLaporan.id);
        if (error) throw error;
        toast.info("Laporan dikembalikan ke Penyuluh untuk direvisi.");
      } else if (actionType === "approve_kabid") {
        if (!profile.ttd_url) {
          toast.error("Anda belum membuat Tanda Tangan Digital Kepala Bidang. Silakan atur TTD terlebih dahulu!");
          setLoading(false);
          onOpenTtd();
          return;
        }
        const nomorSkp = `SKP-PDSPKP/${existingLaporan.tahun}/${String(existingLaporan.bulan).padStart(2, "0")}/${existingLaporan.id.slice(0, 6).toUpperCase()}`;
        const { error } = await supabase
          .from("laporan_bulanan")
          .update({
            status: "disetujui_final",
            kabid_id: profile.id,
            ttd_kabid_url: profile.ttd_url,
            tgl_validasi_kabid: new Date().toISOString(),
            nomor_dokumen_skp: nomorSkp,
            catatan_revisi: null,
          })
          .eq("id", existingLaporan.id);
        if (error) throw error;
        toast.success("VALIDASI FINAL BERHASIL! Dokumen resmi SKP siap dicetak.");
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error("Gagal memproses validasi: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    const kabid =
      profiles.find((p) => p.id === existingLaporan?.kabid_id) ||
      profiles.find((p) => p.role === "kabid" || p.role === "superadmin");
    await generateSkpPdf({
      laporan: existingLaporan || {
        jenis_laporan: jenis,
        bulan,
        tahun,
        kecamatan,
        status: "draft",
      },
      items: rows,
      kabid,
    });
  };

  const stInfo = STATUS_LABELS[status] || STATUS_LABELS.draft;
  return (
    <div className="animate-modal-backdrop fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 sm:p-4 backdrop-blur-xs">
      <div className="animate-modal-panel flex h-full w-full max-w-6xl flex-col sm:h-auto sm:max-h-[94vh] sm:rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-2 border-b px-4 py-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">
                {isEdit ? "Detail & Verifikasi Laporan Bulanan" : "Buat Laporan Bulanan Baru"}
              </h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${stInfo.badge}`}>
                {stInfo.label}
              </span>
            </div>
            {existingLaporan?.catatan_revisi && (
              <p className="mt-1 text-xs font-bold text-rose-700">
                Catatan Revisi: {existingLaporan.catatan_revisi}
              </p>
            )}
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
          >
            <FileDown className="h-4 w-4 text-[#0369A1]" />
            {status === "disetujui_final" ? "Cetak PDF Resmi SKP (Bertanda Tangan)" : "Lihat Contoh Cetakan (PDF)"}
          </button>
          </div>
          <button type="button" onClick={handleTutup} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 hover:bg-slate-100">
            <X className="h-5 w-5" /> Tutup
          </button>
        </div>

        <div
          className="flex-1 space-y-4 overflow-y-auto p-5"
          onChangeCapture={(e) => {
            // Centang pernyataan tidak dihitung sebagai isian
            if (canPenyuluhEdit && e.target.type !== "checkbox" && e.target.type !== "file") adaPerubahanRef.current = true;
          }}
        >
          {similarityPct >= 70 && (
            <div className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
              similarityPct === 100
                ? "border-rose-300 bg-rose-50 text-rose-900"
                : "border-amber-300 bg-amber-50 text-amber-950"
            }`}>
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-bold">
                  {similarityPct === 100
                    ? `Peringatan Anti-Copas: Data 100% identik dengan laporan periode ${prevPeriodLabel}!`
                    : `Perhatian: ${similarityPct}% baris data sama persis dengan laporan periode ${prevPeriodLabel}.`}
                </p>
                <p className="mt-0.5 text-[11px]">
                  Pastikan angka produksi, bahan baku, dan harga telah diperbarui sesuai kondisi realisasi bulan ini.
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="text-[13px] font-medium text-[#475569]">Jenis Laporan Bulanan</label>
              <select
                disabled={!canPenyuluhEdit || isEdit}
                value={jenis}
                onChange={(e) => {
                  const nextKode = e.target.value;
                  const nextSchema = JENIS_LAPORAN_MAP[nextKode];
                  const adaIsi = rows.some((r) =>
                    schema.columns.some(
                      (c) => !c.fixed && c.key !== "ppl_nagari" && c.type !== "computed_sum" && String(r[c.key] ?? "").trim() !== ""
                    )
                  );
                  if (adaIsi && !window.confirm("Ganti jenis laporan? Isian yang sekarang akan hilang.")) return;
                  setJenis(nextKode);
                  if (nextSchema?.fixedJenisIkan) {
                    setRows(nextSchema.fixedJenisIkan.map((ikan) => ({ jenis_ikan: ikan })));
                  } else {
                    setRows([makeEmptyRow(nextSchema)]);
                  }
                }}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-[13px] font-bold text-slate-900"
              >
                {Object.values(JENIS_LAPORAN_MAP).map((j) => (
                  <option key={j.kode} value={j.kode}>{j.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[13px] font-medium text-[#475569]">Bulan &amp; Tahun</label>
              <div className="mt-1 flex gap-1.5">
                <select
                  disabled={!canPenyuluhEdit}
                  value={bulan}
                  onChange={(e) => setBulan(Number(e.target.value))}
                  className="h-10 flex-1 rounded-xl border border-slate-300 bg-white px-2 text-[13px] font-semibold text-slate-900"
                >
                  {NAMA_BULAN.map((b) => (
                    <option key={b.value} value={b.value}>{b.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  disabled={!canPenyuluhEdit}
                  value={tahun}
                  onChange={(e) => setTahun(Number(e.target.value))}
                  className="h-10 w-20 rounded-xl border border-slate-300 bg-white px-2 text-center tabular-nums text-[13px] font-semibold text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="text-[13px] font-medium text-[#475569]">Kecamatan</label>
              <select
                disabled={!canPenyuluhEdit}
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-[13px] font-semibold text-slate-900"
              >
                {(["penyuluh", "penyuluh_staf"].includes(profile.role) && profile.kecamatan_binaan?.length
                  ? profile.kecamatan_binaan
                  : KECAMATAN_PASAMAN
                ).map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
          </div>
          {canPenyuluhEdit && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <p className="text-xs font-extrabold text-[#0369A1]">Cara 1: Isi Langsung di Layar</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Cocok jika data kelompok hanya sedikit.</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {!schema.fixedJenisIkan ? (
                    <button
                      type="button"
                      onClick={addRow}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0369A1] px-3 py-2 text-xs font-bold text-white hover:bg-[#0284C7]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Tambah Baris
                    </button>
                  ) : (
                    <span className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-[11px] font-bold text-[#0369A1]">
                      Daftar 19 Jenis Ikan Baku Tersedia Otomatis
                    </span>
                  )}
                  {!schema.fixedJenisIkan && prevRows.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCopyMasterOnly}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
                    >
                      <CopyCheck className="h-3.5 w-3.5" /> Salin Bulan Lalu ({prevPeriodLabel})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAutoFillEmptyCells}
                    title="Isi tanda - pada kolom huruf yang kosong"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-bold text-[#0369A1] hover:bg-sky-100"
                  >
                    <Wand2 className="h-3.5 w-3.5" /> Isi Kotak Kosong dengan (-)
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-3.5 shadow-2xs">
                <p className="text-xs font-extrabold text-[#0369A1]">Cara 2: Pakai File Excel (.xlsx)</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Unduh format bulan ini, isi di Excel, lalu unggah kembali.</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-white px-3 py-2 text-xs font-bold text-[#0369A1] hover:bg-sky-100"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" /> 1. Unduh Template Excel
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0284C7] px-3 py-2 text-xs font-bold text-white hover:bg-[#0369A1]">
                    <Upload className="h-3.5 w-3.5" /> 2. Unggah Excel (.xlsx)
                    <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportExcel} className="hidden" />
                  </label>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="tabular-nums text-xs font-semibold text-slate-600">
              Total Data: <b className="text-slate-900">{rows.length}</b> baris
            </span>
            <div className="hidden items-center gap-1.5 md:flex">
              <button
                type="button"
                onClick={() => scrollTableBy(-360)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Geser Kiri
              </button>
              <button
                type="button"
                onClick={() => scrollTableBy(360)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Geser Kanan <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="space-y-3 md:hidden">
            {rows.map((r, rIdx) => (
              <div key={rIdx} className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 shadow-2xs">
                <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="rounded-lg bg-[#0369A1] px-2.5 py-0.5 tabular-nums text-xs font-extrabold text-white">
                    Baris #{rIdx + 1}
                  </span>
                  {canPenyuluhEdit && !schema.fixedJenisIkan && (
                    <button
                      type="button"
                      onClick={() => removeRow(rIdx)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-xs font-bold text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {schema.columns.map((c) => {
                    const computedNum =
                      c.type === "computed_sum" && Array.isArray(c.sumKeys)
                        ? c.sumKeys.reduce((acc, k) => acc + (Number(r[k]) || 0), 0)
                        : null;
                    const rawVal = c.type === "computed_sum" ? computedNum : (r[c.key] ?? "");
                    const badge = formatBadgeSatuan(c, rawVal);

                    return (
                      <div key={c.key}>
                        <label className="text-xs font-semibold text-[#475569]">{c.label}</label>
                        {c.fixed ? (
                          <div className="mt-1 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-extrabold text-slate-900">
                            {String(rawVal || "-")}
                          </div>
                        ) : c.type === "computed_sum" ? (
                          <div className="mt-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 tabular-nums text-sm font-extrabold text-[#0369A1]">
                            {computedNum === 0 ? "0" : computedNum.toLocaleString("id-ID")}
                          </div>
                        ) : canPenyuluhEdit ? (
                          <div className="mt-1">
                            {c.type === "multiselect" ? (
                              <MultiSelectIkanCell
                                value={rawVal}
                                options={c.options}
                                onChange={(val) => updateCell(rIdx, c.key, val)}
                              />
                            ) : c.type === "select_custom" ? (
                              <SelectCustomIkanCell
                                value={rawVal}
                                options={c.options}
                                onChange={(val) => updateCell(rIdx, c.key, val)}
                              />
                            ) : c.type === "nagari" ? (
                                PILIHAN_NAGARI(rIdx, c.key, rawVal)
                            ) : c.type === "select" ? (
                              <select
                                value={String(rawVal)}
                                onChange={(e) => updateCell(rIdx, c.key, e.target.value)}
                                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
                              >
                                <option value="">-- Pilih --</option>
                                {(c.options || []).map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={c.type === "number" ? "number" : c.type === "phone" ? "tel" : "text"}
                                placeholder={c.type === "number" ? "0" : c.type === "phone" ? "0812..." : "Isi atau -"}
                                value={String(rawVal)}
                                onChange={(e) => updateCell(rIdx, c.key, e.target.value)}
                                className={`h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm ${
                                  c.type === "number" ? "tabular-nums font-semibold" : ""
                                }`}
                              />
                            )}
                            {badge && (
                              <span className="mt-0.5 block tabular-nums text-[11px] font-bold text-[#0369A1]">
                                {badge}
                              </span>
                            )}
                          </div>
                        ) : (
                          <p className="mt-0.5 text-sm font-semibold text-slate-900">
                            {badge || String(rawVal || "-")}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div
            ref={tableScrollRef}
            className="hidden max-h-[54vh] overflow-auto rounded-2xl border border-slate-200 shadow-inner md:block"
          >
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-20 bg-slate-100 text-xs font-bold text-slate-700 shadow-2xs">
                <tr>
                  <th className="sticky left-0 z-30 w-11 min-w-[44px] border border-slate-300 bg-slate-100 px-2 py-2.5 text-center">No</th>
                  {schema.columns.map((c, cIdx) => (
                    <th
                      key={c.key}
                      className={`${
                        cIdx === 0
                          ? "sticky left-11 z-30 min-w-[185px] border-r-2 border-r-slate-300 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)]"
                          : c.type === "multiselect"
                          ? "min-w-[230px]"
                          : "min-w-[160px]"
                      } border border-slate-300 bg-slate-100 px-2.5 py-2.5`}
                    >
                      {c.label}
                    </th>
                  ))}
                  {canPenyuluhEdit && !schema.fixedJenisIkan && (
                    <th className="w-12 border border-slate-300 bg-slate-100 px-2 py-2.5 text-center">Hapus</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, rIdx) => (
                  <tr key={rIdx} className="odd:bg-white even:bg-slate-50/60 hover:bg-sky-50/40">
                    <td className="sticky left-0 z-10 w-11 min-w-[44px] border border-slate-200 bg-white px-2 py-1.5 text-center tabular-nums font-bold text-slate-500">
                      {rIdx + 1}
                    </td>
                    {schema.columns.map((c, cIdx) => {
                      const computedNum =
                        c.type === "computed_sum" && Array.isArray(c.sumKeys)
                          ? c.sumKeys.reduce((acc, k) => acc + (Number(r[k]) || 0), 0)
                          : null;
                      const rawVal = c.type === "computed_sum" ? computedNum : (r[c.key] ?? "");
                      const badge = formatBadgeSatuan(c, rawVal);
                      const isFirstCol = cIdx === 0;
                      const stickyFirstClass = isFirstCol
                        ? "sticky left-11 z-10 min-w-[185px] bg-white border-r-2 border-r-slate-300 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)]"
                        : "";

                      return (
                        <td key={c.key} className={`border border-slate-200 p-1 align-top ${stickyFirstClass}`}>
                          {c.fixed ? (
                            <span className="block rounded-lg bg-slate-100 px-2.5 py-1.5 font-bold text-slate-900">
                              {String(rawVal || "-")}
                            </span>
                          ) : c.type === "computed_sum" ? (
                            <span className="block rounded-lg bg-sky-50/80 px-2.5 py-1.5 text-right tabular-nums text-[13px] font-extrabold text-[#0369A1]">
                              {computedNum === 0 ? "0" : computedNum.toLocaleString("id-ID")}
                            </span>
                          ) : canPenyuluhEdit ? (
                            <div>
                              {c.type === "multiselect" ? (
                                <MultiSelectIkanCell
                                  value={rawVal}
                                  options={c.options}
                                  onChange={(val) => updateCell(rIdx, c.key, val)}
                                />
                              ) : c.type === "select_custom" ? (
                                <SelectCustomIkanCell
                                  value={rawVal}
                                  options={c.options}
                                  onChange={(val) => updateCell(rIdx, c.key, val)}
                                />
                              ) : c.type === "nagari" ? (
                                PILIHAN_NAGARI(rIdx, c.key, rawVal)
                            ) : c.type === "select" ? (
                                <select
                                  value={String(rawVal)}
                                  onChange={(e) => updateCell(rIdx, c.key, e.target.value)}
                                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-[13px] font-semibold focus:border-[#0284C7] focus:outline-none"
                                >
                                  <option value="">-- Pilih --</option>
                                  {(c.options || []).map((opt) => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type={c.type === "number" ? "number" : c.type === "phone" ? "tel" : "text"}
                                  placeholder={c.type === "number" ? "0" : c.type === "phone" ? "0812..." : ""}
                                  value={String(rawVal)}
                                  onChange={(e) => updateCell(rIdx, c.key, e.target.value)}
                                  className={`h-8 w-full rounded-lg border border-transparent px-2 text-[13px] focus:border-[#0284C7] focus:bg-white focus:outline-none ${
                                    c.type === "number"
                                      ? "text-right tabular-nums font-medium"
                                      : isFirstCol
                                      ? "font-semibold text-slate-900"
                                      : ""
                                  }`}
                                />
                              )}
                              {badge && (
                                <span className="mt-0.5 block px-2 text-right tabular-nums text-[11px] font-bold text-[#0369A1]">
                                  {badge}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span
                              className={`block px-2 py-1 font-medium text-slate-800 ${
                                c.type === "number" ? "text-right tabular-nums" : ""
                              }`}
                            >
                              {badge || String(rawVal || "-")}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    {canPenyuluhEdit && !schema.fixedJenisIkan && (
                      <td className="border border-slate-200 px-2 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(rIdx)}
                          aria-label="Hapus baris"
                          className="inline-flex min-w-[44px] items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {canPenyuluhEdit && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-slate-800">
              <input
                type="checkbox"
                checked={faktaChecked}
                onChange={(e) => setFaktaChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#0369A1]"
              />
              <span className="font-semibold">
                Saya menyatakan bahwa data angka realisasi pada bulan ini telah diperiksa sesuai kondisi lapangan terbaru dan bukan hasil salinan mentah dari bulan sebelumnya.
              </span>
            </label>
          )}

          {(canKoordinatorVerify || canKabidVerify) && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
              <label className="text-[13px] font-semibold text-amber-950">
                Catatan Pemeriksaan / Alasan Revisi (Wajib diisi jika mengembalikan laporan ke Penyuluh):
              </label>
              <input
                type="text"
                placeholder="Contoh: Data masih sama dengan bulan lalu, mohon perbarui angka produksi terbaru..."
                value={catatanRevisi}
                onChange={(e) => setCatatanRevisi(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-amber-300 bg-white px-3 text-[13px]"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-[#F8FAFC] px-5 py-3.5">

          <div className="flex w-full flex-wrap gap-2 sm:w-auto [&>button]:flex-1 [&>button]:justify-center">
            {canPenyuluhEdit && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => saveLaporan("draft")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Save className="h-3.5 w-3.5" /> Simpan Dulu (Belum Dikirim)
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => saveLaporan("menunggu_koordinator")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0369A1] px-4 py-2 text-xs font-bold text-white hover:bg-[#0284C7]"
                >
                  <Send className="h-3.5 w-3.5" /> Kirim ke Koordinator
                </button>
              </>
            )}

            {canKoordinatorVerify && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleVerifikasi("revisi_koor")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Kembalikan (Revisi)
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleVerifikasi("approve_koor")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-bold text-white hover:bg-[#0369A1]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Setujui &amp; Teruskan ke Kabid
                </button>
              </>
            )}

            {canKabidVerify && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleVerifikasi("revisi_kabid")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Kembalikan ke Penyuluh
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleVerifikasi("approve_kabid")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0369A1] px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-[#0284C7]"
                >
                  <CheckCircle2 className="h-4 w-4" /> Validasi Final &amp; TTD Kepala Bidang (SKP)
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
