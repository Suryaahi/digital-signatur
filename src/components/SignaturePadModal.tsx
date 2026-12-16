"use client";

import { useRef, useState } from "react";
import SignatureCanvas from "react-signature-canvas";
import { Eraser, PenTool, Type, Upload, Check } from "lucide-react";

type TabMode = "draw" | "type" | "upload";

interface SignaturePadPanelProps {
  defaultName?: string;
  value: string | null;
  onChange: (pngDataUrl: string) => void;
}

const INK_COLORS = [
  { label: "Hitam", value: "#0f172a" },
  { label: "Biru Tinta", value: "#1e3a8a" },
  { label: "Indigo", value: "#4338ca" },
];

/**
 * Trims transparent outer margins from an HTMLCanvasElement without external deps.
 */
function trimCanvasToPng(source: HTMLCanvasElement): string | null {
  const ctx = source.getContext("2d");
  if (!ctx) return null;
  const { width, height } = source;
  const pixels = ctx.getImageData(0, 0, width, height).data;

  let top = height;
  let bottom = 0;
  let left = width;
  let right = 0;
  let hasContent = false;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = pixels[(y * width + x) * 4 + 3];
      if (alpha > 8) {
        hasContent = true;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }

  if (!hasContent) return null;

  const pad = 12;
  const cropX = Math.max(0, left - pad);
  const cropY = Math.max(0, top - pad);
  const cropW = Math.min(width - cropX, right - left + 1 + pad * 2);
  const cropH = Math.min(height - cropY, bottom - top + 1 + pad * 2);

  const trimmed = document.createElement("canvas");
  trimmed.width = cropW;
  trimmed.height = cropH;
  const tCtx = trimmed.getContext("2d");
  if (!tCtx) return null;
  tCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  return trimmed.toDataURL("image/png");
}

export function SignaturePadPanel({
  defaultName = "",
  value,
  onChange,
}: SignaturePadPanelProps) {
  const [tab, setTab] = useState<TabMode>("draw");
  const [inkColor, setInkColor] = useState<string>("#0f172a");
  const [typedText, setTypedText] = useState<string>(defaultName);
  const [error, setError] = useState<string | null>(null);
  const sigPadRef = useRef<SignatureCanvas | null>(null);

  function handleSaveDrawn() {
    setError(null);
    const pad = sigPadRef.current;
    if (!pad || pad.isEmpty()) {
      setError("Silakan gambar tanda tangan di area kanvas terlebih dahulu.");
      return;
    }
    const png = trimCanvasToPng(pad.getCanvas());
    if (!png) {
      setError("Kanvas tanda tangan masih kosong.");
      return;
    }
    onChange(png);
  }

  function handleClearDrawn() {
    sigPadRef.current?.clear();
    setError(null);
  }

  function handleGenerateTyped() {
    setError(null);
    const text = typedText.trim();
    if (!text) {
      setError("Masukkan nama atau inisial untuk tanda tangan.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 200;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = inkColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Use loaded Caveat handwriting font with cursive fallbacks
    const fontFamily = getComputedStyle(document.documentElement)
      .getPropertyValue("--font-caveat")
      .trim();
    const resolvedFont = fontFamily
      ? `${fontFamily}, "Segoe Script", "Brush Script MT", cursive`
      : `"Caveat", "Segoe Script", "Brush Script MT", cursive`;

    let fontSize = 86;
    ctx.font = `italic 700 ${fontSize}px ${resolvedFont}`;
    while (ctx.measureText(text).width > canvas.width - 48 && fontSize > 32) {
      fontSize -= 4;
      ctx.font = `italic 700 ${fontSize}px ${resolvedFont}`;
    }

    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const png = trimCanvasToPng(canvas);
    if (png) {
      onChange(png);
    }
  }

  function handleUploadPng(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "image/png" && !file.name.toLowerCase().endsWith(".png")) {
      setError("Hanya gambar berformat PNG yang diperbolehkan.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 600;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onChange(canvas.toDataURL("image/png"));
      };
      img.onerror = () => setError("Gagal membaca file PNG.");
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => {
            setTab("draw");
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            tab === "draw"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <PenTool className="h-3.5 w-3.5" />
          Draw
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("type");
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            tab === "type"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Type className="h-3.5 w-3.5" />
          Type
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("upload");
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            tab === "upload"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Upload className="h-3.5 w-3.5" />
          Upload PNG
        </button>
      </div>

      {tab !== "upload" && (
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">Warna Tinta:</span>
          <div className="flex items-center gap-2">
            {INK_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setInkColor(c.value)}
                className={`h-6 w-6 rounded-full border-2 transition ${
                  inkColor === c.value
                    ? "scale-110 border-indigo-500 ring-2 ring-indigo-200"
                    : "border-slate-200"
                }`}
                style={{ backgroundColor: c.value }}
                title={c.label}
              />
            ))}
          </div>
        </div>
      )}

      {tab === "draw" && (
        <div className="space-y-2.5">
          <div className="overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white">
            <SignatureCanvas
              ref={sigPadRef}
              penColor={inkColor}
              canvasProps={{
                width: 340,
                height: 150,
                className: "w-full h-36 cursor-crosshair",
              }}
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearDrawn}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <Eraser className="h-3.5 w-3.5" />
              Hapus
            </button>
            <button
              type="button"
              onClick={handleSaveDrawn}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Check className="h-3.5 w-3.5" />
              Gunakan Tanda Tangan Ini
            </button>
          </div>
        </div>
      )}

      {tab === "type" && (
        <div className="space-y-2.5">
          <input
            type="text"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="Ketik nama Anda..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
          <div
            className="flex h-28 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-center italic"
            style={{
              fontFamily: "var(--font-caveat), 'Segoe Script', cursive",
              fontSize: "2.25rem",
              color: inkColor,
            }}
          >
            {typedText.trim() || "Pratinjau Tanda Tangan"}
          </div>
          <button
            type="button"
            onClick={handleGenerateTyped}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Check className="h-3.5 w-3.5" />
            Gunakan Tanda Tangan Ketik
          </button>
        </div>
      )}

      {tab === "upload" && (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-7 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
          <Upload className="h-6 w-6 text-indigo-600" />
          <span className="mt-2 text-xs font-semibold text-slate-800">
            Pilih gambar tanda tangan (.PNG)
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500">
            Disarankan background transparan
          </span>
          <input
            type="file"
            accept="image/png"
            onChange={handleUploadPng}
            className="hidden"
          />
        </label>
      )}

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}

      {value && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
            Tanda Tangan Aktif
          </p>
          <div className="flex h-16 items-center justify-center rounded-lg bg-white p-2 border border-emerald-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt="Preview tanda tangan"
              className="max-h-12 object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
