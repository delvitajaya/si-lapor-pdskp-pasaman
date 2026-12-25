// Mengirim satu laporan dari antrean offline tanpa membuat data dobel atau setengah jadi.
export async function kirimLaporanOffline(supabase, item) {
  const cek = ({ data, error }) => {
    if (error) throw error;
    return data;
  };
  const status = item.nextStatus || "draft";
  const header = {
    penyuluh_id: item.penyuluh_id,
    koordinator_id: item.koordinator_id,
    jenis_laporan: item.jenis,
    bulan: Number(item.bulan),
    tahun: Number(item.tahun),
    kecamatan: item.kecamatan,
    updated_at: new Date().toISOString(),
  };
  const susun = (id, mulai) =>
    (item.rows || []).map((r, i) => ({ laporan_id: id, urutan: mulai + i + 1, data_json: r }));

  if (item.laporanId) {
    // Ubah laporan yang sudah ada, jangan buat baru
    const lama = cek(await supabase.from("laporan_items").select("urutan").eq("laporan_id", item.laporanId));
    const maks = Math.max(0, ...(lama || []).map((x) => Number(x.urutan) || 0));
    cek(await supabase.from("laporan_bulanan").update({ ...header, status }).eq("id", item.laporanId));
    cek(await supabase.from("laporan_items").insert(susun(item.laporanId, maks)));
    if (maks > 0) {
      cek(await supabase.from("laporan_items").delete().eq("laporan_id", item.laporanId).lte("urutan", maks));
    }
    return;
  }

  // Laporan baru: simpan sebagai draft dulu, baru ubah status setelah isinya masuk
  const baru = cek(await supabase.from("laporan_bulanan").insert({ ...header, status: "draft" }).select().single());
  try {
    cek(await supabase.from("laporan_items").insert(susun(baru.id, 0)));
    if (status !== "draft") {
      cek(await supabase.from("laporan_bulanan").update({ status }).eq("id", baru.id));
    }
  } catch (err) {
    // Gagal di tengah jalan: buang draft setengah jadi supaya tidak dobel saat dicoba lagi
    await supabase.from("laporan_items").delete().eq("laporan_id", baru.id);
    await supabase.from("laporan_bulanan").delete().eq("id", baru.id);
    throw err;
  }
}
