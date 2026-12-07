import { useEffect, useRef, useState } from "react";
import { Eraser, Check, Upload, X, PenTool } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";

export default function SignaturePadModal({ open, onClose, userId, title = "Bubuhkan Tanda Tangan Elektronik", onSaved }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 2.8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    setHasStroke(false);
  }, [open]);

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
    const ctx = canvasRef.current.getContext("2d");
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setDrawing(true);
    setHasStroke(true);
  };

  const moveDraw = (e) => {
    if (!drawing) return;
    e.preventDefault();
    const ctx = canvasRef.current.getContext("2d");
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => setDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const uploadBlob = async (blob) => {
    setUploading(true);
    try {
      const fileName = `${userId}_${Date.now()}.png`;
      const { error: upErr } = await supabase.storage
        .from("ttd-skp")
        .upload(fileName, blob, { contentType: "image/png", upsert: true });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from("ttd-skp").getPublicUrl(fileName);
      const publicUrl = pub.publicUrl;

      await supabase.from("profiles").update({ ttd_url: publicUrl }).eq("id", userId);
      toast.success("Tanda tangan berhasil disimpan!");
      onSaved(publicUrl);
      onClose();
    } catch (err) {
      toast.error("Gagal mengunggah tanda tangan: " + (err.message || "Error"));
    } finally {
      setUploading(false);
    }
  };

  const saveCanvas = () => {
    if (!hasStroke) {
      toast.error("Silakan goreskan tanda tangan terlebih dahulu atau unggah gambar PNG.");
      return;
    }
    canvasRef.current.toBlob((blob) => {
      if (blob) uploadBlob(blob);
    }, "image/png");
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadBlob(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <PenTool className="h-5 w-5 text-emerald-700" />
            <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2.5 text-xs text-slate-600">
          Goreskan tanda tangan Anda di kotak putih di bawah ini (pakai jari/stylus di HP atau mouse di laptop), atau unggah file spesimen TTD (PNG):
        </p>

        <div className="mt-3 overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
          <canvas
            ref={canvasRef}
            width={420}
            height={180}
            onMouseDown={startDraw}
            onMouseMove={moveDraw}
            onMouseUp={endDraw}
            onMouseLeave={endDraw}
            onTouchStart={startDraw}
            onTouchMove={moveDraw}
            onTouchEnd={endDraw}
            className="h-44 w-full cursor-crosshair touch-none bg-white"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={clearCanvas}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            <Eraser className="h-3.5 w-3.5" /> Hapus Ulang
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100">
            <Upload className="h-3.5 w-3.5" /> Unggah PNG TTD
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <div className="mt-4 flex justify-end gap-2 border-t pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={saveCanvas}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Check className="h-4 w-4" /> {uploading ? "Menyimpan..." : "Simpan Tanda Tangan"}
          </button>
        </div>
      </div>
    </div>
  );
}
