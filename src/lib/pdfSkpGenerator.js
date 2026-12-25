import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import * as XLSX from "xlsx";
import { JENIS_LAPORAN_MAP, NAMA_BULAN } from "./formSchemas";
import { supabase } from "./supabase";
import { downloadFileUniversal } from "./nativeDownload";

const DEFAULT_KOP = {
  baris_1: "PEMERINTAH KABUPATEN PASAMAN",
  baris_2: "DINAS PERIKANAN DAN PANGAN",
  alamat: "Jl. Ratulangi No. 05 Lubuk Sikaping Kode Pos 26318",
  kontak: "Website: http://pasamankab.go.id   E-mail: diskan@pasamankab.go.id",
  logo_url: "/logo-pasaman.png",
};

async function fetchKopSettings() {
  try {
    const { data } = await supabase.from("app_settings").select("*").eq("id", 1).single();
    return { ...DEFAULT_KOP, ...(data || {}) };
  } catch {
    return DEFAULT_KOP;
  }
}

async function urlToDataUrl(url) {
  if (!url) return null;
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function drawOfficialKop(doc, kop) {
  const pageW = doc.internal.pageSize.getWidth();
  const logoImg = await urlToDataUrl(kop.logo_url);
  if (logoImg) {
    doc.addImage(logoImg, "PNG", 16, 10, 18, 22);
  }
  const centerX = logoImg ? pageW / 2 + 6 : pageW / 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text(String(kop.baris_1 || "").toUpperCase(), centerX, 14.5, { align: "center" });

  doc.setFontSize(13.5);
  doc.text(String(kop.baris_2 || "").toUpperCase(), centerX, 20.2, { align: "center" });

  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  let nextY = 24.8;
  if (kop.alamat) {
    doc.text(String(kop.alamat), centerX, nextY, { align: "center" });
    nextY += 3.8;
  }
  if (kop.kontak) {
    doc.text(String(kop.kontak), centerX, nextY, { align: "center" });
    nextY += 3.5;
  }

  const lineY = Math.max(nextY, 32);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(14, lineY, pageW - 14, lineY);
  doc.setLineWidth(0.2);
  doc.line(14, lineY + 1, pageW - 14, lineY + 1);

  return lineY + 7;
}
function formatNilai(col, val) {
  if (val === undefined || val === null || String(val).trim() === "") return "-";
  if (col.type === "number" && !Number.isNaN(Number(val))) return Number(val).toLocaleString("id-ID");
  return String(val);
}

// Kolom cetakan = kolom isian + KECAMATAN pada posisi sesuai contoh
function kolomCetak(schema) {
  const cols = [...schema.columns];
  if (schema.posisiKecamatan !== null) {
    cols.splice(schema.posisiKecamatan, 0, { key: "_kecamatan", label: "KECAMATAN" });
  }
  return cols;
}

const barisJudul = (schema, periode) => schema.judul.map((t) => t.replace("{periode}", periode));

const labelBulan = (bulan) => NAMA_BULAN.find((b) => b.value === Number(bulan))?.label || bulan;

function tulisJudul(doc, lines, y) {
  const pageW = doc.internal.pageSize.getWidth();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  lines.forEach((t) => {
    doc.text(t, pageW / 2, y, { align: "center" });
    y += 4.8;
  });
  return y;
}

function gambarTabel(doc, cols, rows, startY, totalRow) {
  const body = rows.map((row, i) => [i + 1, ...cols.map((c) => formatNilai(c, row[c.key]))]);
  if (totalRow) body.push(totalRow);
  autoTable(doc, {
    startY,
    head: [["NO", ...cols.map((c) => c.label)]],
    body,
    margin: { left: 8, right: 8 },
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: cols.length >= 12 ? 5.8 : 7.5,
      cellPadding: cols.length >= 12 ? 0.9 : 1.6,
      overflow: "linebreak",
      valign: "middle",
      lineColor: [51, 65, 85],
      lineWidth: 0.2,
      textColor: [15, 23, 42],
    },
    headStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: "bold", halign: "center" },
    columnStyles: { 0: { cellWidth: 7, halign: "center" } },
    didParseCell: (data) => {
      if (totalRow && data.section === "body" && data.row.index === body.length - 1) {
        data.cell.styles.fontStyle = "bold";
      }
    },
  });
  return doc.lastAutoTable.finalY;
}

async function gambarTandaTangan(doc, { y, tanggal, sapaan, kabid, ttdUrl }) {
  const pageW = doc.internal.pageSize.getWidth();
  if (y + 36 > doc.internal.pageSize.getHeight()) {
    doc.addPage();
    y = 18;
  }
  const x = pageW - 55;
  const center = { align: "center" };
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Lubuk Sikaping, ${tanggal}`, x, y, center);
  doc.text(`${sapaan} ${kabid?.jabatan || "Kabid PDSPKP"}`, x, y + 4, center);
  if (ttdUrl) {
    const img = await urlToDataUrl(ttdUrl);
    if (img) doc.addImage(img, "PNG", x - 18, y + 5, 36, 16);
  }
  doc.setFont("helvetica", "bold");
  doc.text(kabid?.nama_lengkap || "....................................", x, y + 25, center);
  doc.setFont("helvetica", "normal");
  doc.text(`NIP. ${kabid?.nip || "-"}`, x, y + 29, center);
  return y;
}

const tanggalIndo = (d) =>
  new Date(d || Date.now()).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

const buatDokumen = () => new jsPDF({ orientation: "landscape", unit: "mm", format: [215, 330] });

export async function generateSkpPdf({ laporan, items, kabid }) {
  const schema = JENIS_LAPORAN_MAP[laporan.jenis_laporan] || JENIS_LAPORAN_MAP.pengolahan_ikan;
  const doc = buatDokumen();
  const sah = laporan.status === "disetujui_final";
  const periode = `BULAN ${labelBulan(laporan.bulan)} ${laporan.tahun}`;

  let y = await drawOfficialKop(doc, await fetchKopSettings());
  y = tulisJudul(doc, barisJudul(schema, periode), y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const info = [`Kecamatan: ${laporan.kecamatan}`];
  if (schema.tampilkanNamaPpl && laporan.penyuluh_id) {
    const { data } = await supabase.from("profiles").select("nama_lengkap").eq("id", laporan.penyuluh_id).single();
    if (data?.nama_lengkap) info.push(`Nama PPL Nagari: ${data.nama_lengkap}`);
  }
  if (!sah) info.push("DRAFT PRATINJAU");
  if (laporan.nomor_dokumen_skp) info.push(`No. Dokumen SKP: ${laporan.nomor_dokumen_skp}`);
  doc.text(info.join("   |   "), 8, y);

  const rows = items.map((r) => ({ ...r, _kecamatan: laporan.kecamatan }));
  let akhir = gambarTabel(doc, kolomCetak(schema), rows, y + 2);

  akhir = await gambarTandaTangan(doc, {
    y: akhir + 8,
    tanggal: tanggalIndo(laporan.tgl_validasi_kabid),
    sapaan: "Menyetujui,",
    kabid,
    ttdUrl: sah ? laporan.ttd_kabid_url || kabid?.ttd_url : null,
  });

  if (sah) {
    try {
      const qr = await QRCode.toDataURL(
        `${window.location.origin}/?skp=${encodeURIComponent(laporan.nomor_dokumen_skp || laporan.id)}`,
        { width: 120, margin: 1 }
      );
      doc.addImage(qr, "PNG", 14, akhir, 18, 18);
      doc.setFontSize(6.5);
      doc.text("Dokumen Sah Elektronik", 14, akhir + 21);
    } catch {
      // Abaikan jika QR gagal
    }
  }

  const kec = String(laporan.kecamatan || "PASAMAN").replace(/\s+/g, "_");
  await downloadFileUniversal(
    doc.output("arraybuffer"),
    `SKP_${laporan.jenis_laporan.toUpperCase()}_${kec}_${labelBulan(laporan.bulan)}_${laporan.tahun}.pdf`,
    "application/pdf"
  );
}

// Rekap triwulan pengolahan ikan: satu baris per UPI + produk.
// Bahan baku & produksi dijumlahkan, data lain diambil dari bulan terakhir.
const KOLOM_DIJUMLAH = ["kapasitas_bahan_baku", "kapasitas_produk"];

function gabungTriwulan(rows) {
  const map = new Map();
  [...rows]
    .sort((a, b) => a._bulan - b._bulan)
    .forEach((row) => {
      const kunci = [row._kecamatan, row.nama_upi, row.nama_pemilik, row.jenis_produk]
        .map((v) => String(v ?? "").trim().toLowerCase())
        .join("|");
      const lama = map.get(kunci);
      const baru = { ...lama, ...row, _bulanAda: new Set(lama?._bulanAda).add(row._bulan) };
      KOLOM_DIJUMLAH.forEach((key) => {
        baru[key] = (Number(lama?.[key]) || 0) + (Number(row[key]) || 0);
      });
      map.set(kunci, baru);
    });
  return [...map.values()].map((r) => ({
    ...r,
    _terlapor: [...r._bulanAda].map((b) => String(labelBulan(b)).slice(0, 3)).join(", "),
  }));
}

export async function generateRekapKabupaten({
  jenisLaporan,
  bulan,
  triwulan,
  tahun,
  laporanList,
  allItemsMap,
  kabid,
  format = "pdf",
}) {
  const schema = JENIS_LAPORAN_MAP[jenisLaporan] || JENIS_LAPORAN_MAP.pengolahan_ikan;
  const romawi = ["I", "II", "III", "IV"][triwulan - 1];
  const periode = triwulan ? `TRIWULAN ${romawi} TAHUN ${tahun}` : `BULAN ${labelBulan(bulan)} ${tahun}`;
  const namaPeriode = triwulan ? `TRIWULAN_${romawi}` : labelBulan(bulan);

  let rows = [];
  [...laporanList]
    .sort((a, b) => String(a.kecamatan).localeCompare(String(b.kecamatan)))
    .forEach((lap) => {
      (allItemsMap[lap.id] || []).forEach((item) => {
        rows.push({ ...item, _kecamatan: lap.kecamatan, _bulan: Number(lap.bulan) });
      });
    });

  let cols = kolomCetak(schema);
  if (triwulan) {
    rows = gabungTriwulan(rows);
    cols = [
      ...cols.map((c) =>
        KOLOM_DIJUMLAH.includes(c.key)
          ? { ...c, label: c.key === "kapasitas_produk" ? "TOTAL PRODUKSI TRIWULAN" : "TOTAL BAHAN BAKU TRIWULAN (kg)" }
          : c
      ),
      { key: "_terlapor", label: "BULAN TERLAPOR" },
    ];
  }

  const nilaiTotal = (c) => rows.reduce((acc, r) => acc + (Number(r[c.key]) || 0), 0);
  const totalRow = triwulan
    ? ["", ...cols.map((c, i) => (i === 0 ? "JUMLAH" : KOLOM_DIJUMLAH.includes(c.key) ? formatNilai(c, nilaiTotal(c)) : ""))]
    : null;

  if (format === "excel") {
    const aoa = [
      ...barisJudul(schema, periode).map((t) => [t]),
      [],
      ["NO", ...cols.map((c) => c.label)],
      ...rows.map((r, i) => [i + 1, ...cols.map((c) => r[c.key] ?? "")]),
    ];
    if (totalRow) aoa.push(["", ...cols.map((c, i) => (i === 0 ? "JUMLAH" : KOLOM_DIJUMLAH.includes(c.key) ? nilaiTotal(c) : ""))]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 5 }, ...cols.map(() => ({ wch: 20 }))];
    ws["!merges"] = schema.judul.map((_, r) => ({ s: { r, c: 0 }, e: { r, c: cols.length } }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap");
    await downloadFileUniversal(
      XLSX.write(wb, { bookType: "xlsx", type: "array" }),
      `REKAP_${jenisLaporan.toUpperCase()}_${namaPeriode}_${tahun}.xlsx`,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    return;
  }

  const doc = buatDokumen();
  let y = await drawOfficialKop(doc, await fetchKopSettings());
  y = tulisJudul(doc, barisJudul(schema, periode), y);
  const akhir = gambarTabel(doc, cols, rows, y, totalRow);
  await gambarTandaTangan(doc, {
    y: akhir + 8,
    tanggal: tanggalIndo(),
    sapaan: "Mengetahui,",
    kabid,
    ttdUrl: kabid?.ttd_url,
  });
  await downloadFileUniversal(
    doc.output("arraybuffer"),
    `REKAP_${jenisLaporan.toUpperCase()}_${namaPeriode}_${tahun}.pdf`,
    "application/pdf"
  );
}
