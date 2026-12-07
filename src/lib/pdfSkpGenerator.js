import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import { JENIS_LAPORAN_MAP, NAMA_BULAN } from "./formSchemas";

const fmtNum = (val) => {
  const n = Number(val);
  if (Number.isNaN(n)) return String(val ?? "");
  return n.toLocaleString("id-ID");
};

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

export async function generateSkpPdf({ laporan, items, penyuluh, koordinator, kabid }) {
  const schema = JENIS_LAPORAN_MAP[laporan.jenis_laporan];
  if (!schema) throw new Error("Jenis laporan tidak dikenali");

  const bulanObj = NAMA_BULAN.find((b) => b.value === Number(laporan.bulan));
  const bulanNama = bulanObj ? bulanObj.label : String(laporan.bulan);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  // Kop / Header Resmi Laporan (Sesuai Contoh PDF Bidang PDSKP Pasaman)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(schema.judulPdf, pageW / 2, 14, { align: "center" });
  doc.text(`${schema.subjudulPdf} BULAN ${bulanNama} ${laporan.tahun}`, pageW / 2, 19.5, { align: "center" });
  doc.text("KABUPATEN PASAMAN", pageW / 2, 25, { align: "center" });

  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.text(`Wilayah / Kecamatan : ${laporan.kecamatan}`, 14, 32);
  doc.text(`Penyuluh Perikanan   : ${penyuluh?.nama_lengkap || "-"} (NIP. ${penyuluh?.nip || "-"})`, 14, 36.5);
  if (laporan.nomor_dokumen_skp) {
    doc.setFont("helvetica", "bold");
    doc.text(`No. Validasi SKP : ${laporan.nomor_dokumen_skp}`, pageW - 14, 32, { align: "right" });
  }

  // Susun Kolom & Baris Tabel
  const cols = [{ header: "NO", dataKey: "no" }, ...schema.columns.map((c) => ({ header: c.label.toUpperCase(), dataKey: c.key }))];

  const bodyRows = items.map((rowObj, idx) => {
    const r = { no: idx + 1 };
    schema.columns.forEach((c) => {
      const raw = rowObj[c.key];
      r[c.key] = c.type === "number" && raw !== "" && raw !== undefined ? fmtNum(raw) : String(raw ?? "-");
    });
    return r;
  });

  // Baris TOTAL Otomatis di bagian bawah tabel
  const totalRow = { no: "" };
  schema.columns.forEach((c, idx) => {
    if (idx === 0) {
      totalRow[c.key] = "TOTAL";
    } else if (c.sum) {
      const sumVal = items.reduce((acc, it) => acc + (Number(it[c.key]) || 0), 0);
      totalRow[c.key] = fmtNum(sumVal);
    } else {
      totalRow[c.key] = "";
    }
  });
  bodyRows.push(totalRow);

  autoTable(doc, {
    startY: 40,
    columns: cols,
    body: bodyRows,
    theme: "grid",
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor:,
      lineColor:,
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor:,
      textColor:,
      fontStyle: "bold",
      halign: "center",
    },
    didParseCell: (data) => {
      if (data.row.index === bodyRows.length - 1) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor =;
      }
      if (data.column.dataKey === "no") {
        data.cell.styles.halign = "center";
      }
    },
  });

  // Blok Tanda Tangan Berjenjang (Koordinator Penyuluh & Kepala Bidang PDSKP)
  let finalY = (doc.lastAutoTable?.finalY || 140) + 10;
  if (finalY > 165) {
    doc.addPage();
    finalY = 20;
  }

  const tglSah = laporan.tgl_validasi_kabid
    ? new Date(laporan.tgl_validasi_kabid).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })
    : new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });

  // Kiri: Koordinator Penyuluh
  const leftX = 35;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Mengetahui / Telah Diverifikasi,", leftX, finalY);
  doc.text("Koordinator Penyuluh Perikanan", leftX, finalY + 4.5);

  const ttdKoorImg = await urlToDataUrl(laporan.ttd_koordinator_url || koordinator?.ttd_url);
  if (ttdKoorImg) {
    doc.addImage(ttdKoorImg, "PNG", leftX + 4, finalY + 6, 36, 16);
  }

  doc.setFont("helvetica", "bold");
  doc.text(koordinator?.nama_lengkap || "(....................................)", leftX, finalY + 26);
  doc.setFont("helvetica", "normal");
  doc.text(`NIP. ${koordinator?.nip || "-"}`, leftX, finalY + 30.5);

  // Kanan: Kepala Bidang PDSKP (Sahlan Siregar, S.Pi)
  const rightX = pageW - 95;
  doc.text(`Lubuk Sikaping, ${tglSah}`, rightX, finalY);
  doc.text(kabid?.jabatan || "Kabid PDSKP", rightX, finalY + 4.5);

  const ttdKabidImg = await urlToDataUrl(laporan.ttd_kabid_url || kabid?.ttd_url);
  if (ttdKabidImg) {
    doc.addImage(ttdKabidImg, "PNG", rightX + 4, finalY + 6, 36, 16);
  }

  doc.setFont("helvetica", "bold");
  doc.text(kabid?.nama_lengkap || "SAHLAN SIREGAR, S.Pi", rightX, finalY + 26);
  doc.setFont("helvetica", "normal");
  doc.text(`NIP. ${kabid?.nip || "198404042010011018"}`, rightX, finalY + 30.5);

  // QR Code Bukti Validasi Elektronik SKP di Tengah Bawah
  if (laporan.status === "disetujui_final") {
    const qrPayload = `SAH SKP DINAS PERIKANAN PASAMAN | No: ${laporan.nomor_dokumen_skp || laporan.id} | Penyuluh: ${penyuluh?.nama_lengkap} | Kabid: ${kabid?.nama_lengkap || "SAHLAN SIREGAR, S.Pi"}`;
    const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 120, margin: 1 });
    doc.addImage(qrDataUrl, "PNG", pageW / 2 - 11, finalY + 3, 22, 22);
    doc.setFontSize(6.5);
    doc.text("Dokumen Sah Bukti Dukung SKP", pageW / 2, finalY + 28, { align: "center" });
  }

  const fileName = `SKP_${laporan.jenis_laporan}_${laporan.kecamatan}_${bulanNama}_${laporan.tahun}.pdf`;
  doc.save(fileName);
}
