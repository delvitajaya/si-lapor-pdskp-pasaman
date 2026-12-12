import { useEffect, useRef, useState } from "react";
import { Eraser, Check, X, PenTool } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";

export default function SignaturePadModal({ open, onClose, userId, onSaved, title = "Buat Tanda Tangan Elektronik" }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 2.6;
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

  const saveSignature = async () => {
    if (!hasStroke) {
      toast.error("Silakan goreskan tanda tangan terlebih dahulu di kotak putih.");
      return;
    }
    setSaving(true);
    try {
      const blob = await new Promise((resolve) => canvasRef.current.toBlob(resolve, "image/png"));
      const filePath = `${userId}/ttd-${Date.now()}.png`;
      const { error: upErr } = await supabase.storage.from("ttd-pejabat").upload(filePath, blob, {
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
      </div>
    </div>
  );
}
