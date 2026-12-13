import { useEffect, useRef, useState } from "react";
import { Eraser, Check, X, PenTool, Upload, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";

export default function SignaturePadModal({ open, onClose, userId, onSaved, title = "Buat Tanda Tangan Elektronik" }) {
  const canvasRef = useRef(null);
  const [mode, setMode] = useState("draw"); // "draw" | "upload"
  const [drawing, setDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [uploadedPreview, setUploadedPreview] = useState("");
  const [uploadedBlob, setUploadedBlob] = useState(null);
  const [removeWhiteBg, setRemoveWhiteBg] = useState(true);
  const [rawUploadUrl, setRawUploadUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode("draw");
    setUploadedPreview("");
    setUploadedBlob(null);
    setRawUploadUrl("");
    setHasStroke(false);
  }, [open]);

  useEffect(() => {
    if (!open || mode !== "draw" || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    setHasStroke(false);
  }, [open, mode]);

  useEffect(() => {
    if (!rawUploadUrl) return;
    const img = new window.Image();
    img.onload = () => {
      const maxW = 520;
      const scale = Math.min(1, maxW / img.width);
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);

      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const ctx = off.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);

      if (removeWhiteBg) {
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          if (r > 215 && g > 215 && b > 215) {
            d[i + 3] = 0;
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      setUploadedPreview(off.toDataURL("image/png"));
      off.toBlob((blob) => setUploadedBlob(blob), "image/png");
    };
    img.src = rawUploadUrl;
  }, [rawUploadUrl, removeWhiteBg]);

  if (!open) return null;
  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e) => {
    e.preventDefault();
    const { x, y } = getPos(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(x, y);
    setDrawing(true);
    setHasStroke(true);
  };

  const moveDraw = (e) => {
    if (!drawing) return;
    e.preventDefault();
    const { x, y } = getPos(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => setDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleSelectUploadFile = (e) => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setRawUploadUrl(String(ev.target?.result || ""));
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const saveSignature = async () => {
    let finalBlob = null;
    if (mode === "draw") {
      if (!hasStroke) {
        toast.error("Silakan goreskan tanda tangan terlebih dahulu di kotak putih.");
        return;
      }
      finalBlob = await new Promise((resolve) => canvasRef.current.toBlob(resolve, "image/png"));
    } else {
      if (!uploadedBlob) {
        toast.error("Silakan pilih file gambar tanda tangan (.png / .jpg) terlebih dahulu.");
        return;
      }
      finalBlob = uploadedBlob;
    }

    setSaving(true);
    try {
      const filePath = `${userId}/ttd-${Date.now()}.png`;
      const { error: upErr } = await supabase.storage.from("ttd-pejabat").upload(filePath, finalBlob, {
        contentType: "image/png",
        upsert: true,
      });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from("ttd-pejabat").getPublicUrl(filePath);
      const ttdUrl = pub.publicUrl;

      const { error: dbErr } = await supabase.from("profiles").update({ ttd_url: ttdUrl }).eq("id", userId);
      if (dbErr) throw dbErr;

      toast.success("Tanda tangan elektronik berhasil disimpan!");
      onSaved(ttdUrl);
      onClose();
    } catch (err) {
      toast.error("Gagal menyimpan tanda tangan: " + (err.message || "Error"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="animate-modal-panel w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <PenTool className="h-5 w-5 text-[#0369A1]" />
            <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode("draw")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-extrabold transition-all ${
              mode === "draw" ? "bg-white text-[#0369A1] shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <PenTool className="h-3.5 w-3.5" /> Gores di Layar
          </button>
          <button
            type="button"
            onClick={() => setMode("upload")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-extrabold transition-all ${
              mode === "upload" ? "bg-white text-[#0369A1] shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Upload className="h-3.5 w-3.5" /> Upload Gambar TTD
          </button>
        </div>

        {mode === "draw" ? (
          <>
            <p className="mt-2.5 text-xs text-slate-600">
              Goreskan tanda tangan di kotak putih di bawah ini (latar otomatis transparan saat dicetak pada PDF resmi SKP):
            </p>

            <div className="relative mt-3 overflow-hidden rounded-2xl border-2 border-dashed border-sky-300 bg-white shadow-inner">
              {!hasStroke && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-sm font-semibold text-slate-300">Tanda tangan di sini</span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-10 bottom-8 border-b border-dashed border-slate-300" />
              <canvas
                ref={canvasRef}
                width={520}
                height={210}
                onMouseDown={startDraw}
                onMouseMove={moveDraw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={moveDraw}
                onTouchEnd={endDraw}
                className="relative z-10 h-48 w-full cursor-crosshair touch-none"
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={clearCanvas}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                <Eraser className="h-4 w-4" /> Hapus Ulang
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={saveSignature}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0369A1] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#0284C7] disabled:opacity-50"
              >
                <Check className="h-4 w-4" /> {saving ? "Menyimpan..." : "Simpan Tanda Tangan"}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2.5 text-xs text-slate-600">
              Unggah file scan/foto tanda tangan pejabat (<b>.png</b> transparan atau <b>.jpg</b> berlatar putih bersih):
            </p>

            <div className="mt-3 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-sky-300 bg-[#F8FAFC] p-4 text-center">
              {uploadedPreview ? (
                <div className="space-y-2">
                  <div className="mx-auto flex h-36 w-full max-w-xs items-center justify-center rounded-xl border border-slate-200 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] p-2">
                    <img src={uploadedPreview} alt="Pratinjau TTD" className="max-h-32 object-contain" />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3.5 w-3.5" /> Ganti File Gambar
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleSelectUploadFile} className="hidden" />
                  </label>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center py-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-[#0369A1]">
                    <ImageIcon className="h-6 w-6" />
                  </div>
                  <span className="mt-2 text-xs font-extrabold text-[#0369A1]">Klik untuk Memilih Gambar TTD</span>
                  <span className="mt-0.5 text-[11px] text-slate-500">Format PNG atau JPG (Maks. 2 MB)</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleSelectUploadFile} className="hidden" />
                </label>
              )}
            </div>

            {uploadedPreview && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={removeWhiteBg}
                  onChange={(e) => setRemoveWhiteBg(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0369A1]"
                />
                Otomatis hilangkan latar putih agar transparan di PDF SKP
              </label>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={saving || !uploadedBlob}
                onClick={saveSignature}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0369A1] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#0284C7] disabled:opacity-50"
              >
                <Check className="h-4 w-4" /> {saving ? "Menyimpan..." : "Simpan Tanda Tangan"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
