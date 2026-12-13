import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import * as XLSX from "xlsx";
import { JENIS_LAPORAN_MAP, NAMA_BULAN } from "./formSchemas";
import { supabase } from "./supabase";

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
function formatPdfCellValue(col, rawVal) {
  if (rawVal === undefined || rawVal === null || String(rawVal).trim() === "") return "-";
  if (col.type === "number" || col.type === "computed_sum") {
    const num = Number(rawVal);
    if (Number.isNaN(num)) return String(rawVal);
    const s = num.toLocaleString("id-ID");
    if (col.format === "ton_bln") {
      const ton = (num / 1000).toLocaleString("id-ID", { maximumFractionDigits: 3 });
      return `${ton} Ton/bln`;
    }
    if (col.format === "kg_bln") return `${s} kg/bln`;
    if (col.format === "kg_bln_cap") return `${s} Kg/bln`;
    if (col.format === "kg") return `${s} Kg`;
    if (col.format === "orang") return `${s} Org`;
    if (col.format === "ekor") return `${s} Ekor/Bln`;
    if (col.format === "rp_ekor") return `Rp ${s},-/Ekor`;
    if (col.format === "rp_plain") return `Rp ${s}`;
    if (col.format === "rp_kg_nospace") return `Rp ${s},-/kg`;
    if (col.format === "rp_kg_space") return `Rp ${s},- /kg`;
    return s;
  }
  return String(rawVal);
}

function buildTableData(schema, items) {
  const cols = schema.columns;
  const head = [["No", ...cols.map((c) => c.label)]];
  const sums = {};
  cols.forEach((c) => {
    if (c.type === "number" || c.type === "computed_sum") sums[c.key] = 0;
  });

  const body = items.map((row, idx) => {
    const cells = cols.map((c) => {
      const val =
        c.type === "computed_sum" && Array.isArray(c.sumKeys)
          ? c.sumKeys.reduce((acc, k) => acc + (Number(row[k]) || 0), 0)
          : row[c.key];
      if (sums[c.key] !== undefined && val !== "" && val !== undefined && val !== null) {
        const num = Number(val);
        if (!Number.isNaN(num)) sums[c.key] += num;
      }
      return formatPdfCellValue(c, val);
    });
    return [idx + 1, ...cells];
  });

  const hasNumeric = Object.keys(sums).length > 0 && !schema.fixedJenisIkan;
  if (hasNumeric && items.length > 0) {
    const totalRow = [
      "",
      ...cols.map((c, idx) => {
        if (idx === 0) return "JUMLAH / TOTAL";
        if (sums[c.key] !== undefined) return formatPdfCellValue(c, sums[c.key]);
        return "";
      }),
    ];
    body.push(totalRow);
  }

  return { head, body, hasTotalRow: hasNumeric && items.length > 0 };
}

function buildColumnStyles(schema) {
  const styles = {
    0: { cellWidth: 8, halign: "center" },
  };
  schema.columns.forEach((c, idx) => {
    const colIndex = idx + 1;
    if (c.type === "number" || c.type === "computed_sum") {
      styles[colIndex] = { halign: "right" };
    } else if (c.type === "phone") {
      styles[colIndex] = { halign: "center", cellWidth: 23 };
    } else if (c.key === "ukuran_cm") {
      styles[colIndex] = { halign: "center", cellWidth: 16 };
    } else if (c.key === "kondisi") {
      styles[colIndex] = { halign: "center", cellWidth: 18 };
    }
  });
  return styles;
}
export async function generateSkpPdf({ laporan, items, penyuluh, koordinator, kabid }) {
  const schema = JENIS_LAPORAN_MAP[laporan.jenis_laporan] || JENIS_LAPORAN_MAP.pengolahan_ikan;
  const pageFormat = schema.pageSize === "f4" ? new Array(215, 330) : "a4";
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: pageFormat });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const kop = await fetchKopSettings();

  let y = await drawOfficialKop(doc, kop);

  const blnLabel = NAMA_BULAN.find((b) => b.value === Number(laporan.bulan))?.label || laporan.bulan;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(schema.judulResmi, pageW / 2, y, { align: "center" });
  y += 5;

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Kecamatan: ${laporan.kecamatan}   |   Periode: ${blnLabel} ${laporan.tahun}   |   Status: ${
      laporan.status === "disetujui_final" ? "SAH / TERVALIDASI SKP" : "DRAFT PRATINJAU"
    }`,
    pageW / 2,
    y,
    { align: "center" }
  );
  y += 4.5;

  if (laporan.nomor_dokumen_skp) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(`Nomor Dokumen SKP: ${laporan.nomor_dokumen_skp}`, pageW / 2, y, { align: "center" });
    y += 4;
  }

  const { head, body, hasTotalRow } = buildTableData(schema, items);
  const isCompactTable = schema.columns.length >= 10;

  autoTable(doc, {
    startY: y + 1,
    head,
    body,
    margin: { left: 12, right: 12 },
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: isCompactTable ? 6.5 : 7.5,
      cellPadding: isCompactTable ? 1.4 : 1.8,
      overflow: "linebreak",
      valign: "middle",
      lineColor: new Array(148, 163, 184),
      lineWidth: 0.2,
      textColor: new Array(15, 23, 42),
    },
    headStyles: {
      fillColor: new Array(3, 105, 161),
      textColor: 255,
      fontStyle: "bold",
      fontSize: isCompactTable ? 6.5 : 7.5,
      halign: "center",
      valign: "middle",
    },
    columnStyles: buildColumnStyles(schema),
    didParseCell: (data) => {
      if (hasTotalRow && data.section === "body" && data.row.index === body.length - 1) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor = new Array(224, 242, 254);
      }
    },
  });

  let finalY = (doc.lastAutoTable?.finalY || y + 20) + 8;
  if (finalY + 42 > pageH) {
    doc.addPage(pageFormat, "landscape");
    finalY = 18;
  }

  const tglText = laporan.tgl_validasi_kabid
    ? new Date(laporan.tgl_validasi_kabid).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  const col1X = 38;
  const col2X = pageW / 2;
  const col3X = pageW - 48;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Penyuluh Perikanan,", col1X, finalY + 4, { align: "center" });
  doc.text("Mengetahui,", col2X, finalY, { align: "center" });
  doc.text("Koordinator Penyuluh,", col2X, finalY + 4, { align: "center" });
  doc.text(`Lubuk Sikaping, ${tglText}`, col3X, finalY, { align: "center" });
  doc.text(`Menyetujui, ${kabid?.jabatan || "Kabid PDSPKP"}`, col3X, finalY + 4, { align: "center" });

  if (laporan.status === "disetujui_final" && (laporan.ttd_kabid_url || kabid?.ttd_url)) {
    const ttdImg = await urlToDataUrl(laporan.ttd_kabid_url || kabid?.ttd_url);
    if (ttdImg) {
      doc.addImage(ttdImg, "PNG", col3X - 18, finalY + 5, 36, 16);
    }
  }

  const nameY = finalY + 25;
  doc.setFont("helvetica", "bold");
  doc.text(penyuluh?.nama_lengkap || "....................................", col1X, nameY, { align: "center" });
  doc.text(koordinator?.nama_lengkap || "....................................", col2X, nameY, { align: "center" });
  doc.text(kabid?.nama_lengkap || "....................................", col3X, nameY, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`NIP. ${penyuluh?.nip || "-"}`, col1X, nameY + 4, { align: "center" });
  doc.text(`NIP. ${koordinator?.nip || "-"}`, col2X, nameY + 4, { align: "center" });
  doc.text(`NIP. ${kabid?.nip || "-"}`, col3X, nameY + 4, { align: "center" });

  if (laporan.status === "disetujui_final") {
    try {
      const qrPayload = `${window.location.origin}/?skp=${encodeURIComponent(laporan.nomor_dokumen_skp || laporan.id)}`;
      const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 120, margin: 1 });
      doc.addImage(qrDataUrl, "PNG", 14, finalY + 2, 18, 18);
      doc.setFontSize(6.5);
      doc.text("Dokumen Sah Elektronik", 14, finalY + 22);
    } catch {
      // Abaikan jika QR gagal
    }
  }

  const safeKec = String(laporan.kecamatan || "PASAMAN").replace(/\s+/g, "_");
  doc.save(`SKP_${laporan.jenis_laporan.toUpperCase()}_${safeKec}_${blnLabel}_${laporan.tahun}.pdf`);
}

export async function generateRekapKabupaten({
  jenisLaporan,
  bulan,
  tahun,
  laporanList,
  allItemsMap,
  kabid,
  format = "pdf",
}) {
  const schema = JENIS_LAPORAN_MAP[jenisLaporan] || JENIS_LAPORAN_MAP.pengolahan_ikan;
  const blnLabel = NAMA_BULAN.find((b) => b.value === Number(bulan))?.label || bulan;

  const combinedRows = [];
  laporanList.forEach((lap) => {
    const list = allItemsMap[lap.id] || [];
    list.forEach((item) => {
      combinedRows.push({
        ...item,
        _kecamatan: lap.kecamatan,
      });
    });
  });

  if (format === "excel") {
    const cols = schema.columns;
    const headerRow = new Array("NO", "KECAMATAN", ...cols.map((c) => c.label));
    const aoa = new Array(
      new Array(`REKAPITULASI KABUPATEN PASAMAN — ${schema.judulResmi}`),
      new Array(`PERIODE: ${blnLabel} ${tahun} | TOTAL KECAMATAN: ${laporanList.length}`),
      new Array(),
      headerRow,
      ...combinedRows.map((row, idx) =>
        new Array(
          idx + 1,
          row._kecamatan,
          ...cols.map((c) => {
            if (c.type === "computed_sum" && Array.isArray(c.sumKeys)) {
              return c.sumKeys.reduce((acc, k) => acc + (Number(row[k]) || 0), 0);
            }
            return row[c.key] ?? "";
          })
        )
      )
    );
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap_Kabupaten");
    XLSX.writeFile(wb, `REKAP_KABUPATEN_${jenisLaporan.toUpperCase()}_${blnLabel}_${tahun}.xlsx`);
    return;
  }

  const pageFormat = schema.pageSize === "f4" ? new Array(215, 330) : "a4";
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: pageFormat });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const kop = await fetchKopSettings();

  let y = await drawOfficialKop(doc, kop);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(`REKAPITULASI ${schema.judulResmi}`, pageW / 2, y, { align: "center" });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `Tingkat Kabupaten Pasaman   |   Periode: ${blnLabel} ${tahun}   |   Jumlah Kecamatan Terhimpun: ${laporanList.length}`,
    pageW / 2,
    y,
    { align: "center" }
  );
  y += 5;

  const rekapSchema = {
    ...schema,
    columns: new Array({ key: "_kecamatan", label: "Kecamatan" }, ...schema.columns),
  };
  const { head, body, hasTotalRow } = buildTableData(rekapSchema, combinedRows);
  const isCompactTable = rekapSchema.columns.length >= 10;

  autoTable(doc, {
    startY: y,
    head,
    body,
    margin: { left: 10, right: 10 },
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: isCompactTable ? 6.2 : 7.2,
      cellPadding: isCompactTable ? 1.3 : 1.7,
      overflow: "linebreak",
      valign: "middle",
      lineColor: new Array(148, 163, 184),
      lineWidth: 0.2,
      textColor: new Array(15, 23, 42),
    },
    headStyles: {
      fillColor: new Array(3, 105, 161),
      textColor: 255,
      fontStyle: "bold",
      fontSize: isCompactTable ? 6.2 : 7.2,
      halign: "center",
      valign: "middle",
    },
    columnStyles: buildColumnStyles(rekapSchema),
    didParseCell: (data) => {
      if (hasTotalRow && data.section === "body" && data.row.index === body.length - 1) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor = new Array(224, 242, 254);
      }
    },
  });

  let finalY = (doc.lastAutoTable?.finalY || y + 20) + 8;
  if (finalY + 38 > pageH) {
    doc.addPage(pageFormat, "landscape");
    finalY = 18;
  }

  const tglText = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const signX = pageW - 55;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Lubuk Sikaping, ${tglText}`, signX, finalY, { align: "center" });
  doc.text(`Menyetujui, ${kabid?.jabatan || "Kabid PDSPKP"}`, signX, finalY + 4, { align: "center" });

  if (laporan.status === "disetujui_final" && (laporan.ttd_kabid_url || kabid?.ttd_url)) {
    const ttdImg = await urlToDataUrl(laporan.ttd_kabid_url || kabid?.ttd_url);
    if (ttdImg) {
      doc.addImage(ttdImg, "PNG", signX - 18, finalY + 5, 36, 16);
    }
  }

  const nameY = finalY + 25;
  doc.setFont("helvetica", "bold");
  doc.text(kabid?.nama_lengkap || "....................................", signX, nameY, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`NIP. ${kabid?.nip || "-"}`, signX, nameY + 4, { align: "center" });

  doc.save(`REKAP_KABUPATEN_${jenisLaporan.toUpperCase()}_${blnLabel}_${tahun}.pdf`);
}
