"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Move,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { SignaturePadPanel } from "./SignaturePadModal";

interface PdfInteractiveSignerProps {
  documentId: string;
  documentTitle: string;
  fileName: string;
  signerName: string;
  initialStatus: string;
}

export function PdfInteractiveSigner({
  documentId,
  documentTitle,
  fileName,
  signerName,
  initialStatus,
}: PdfInteractiveSignerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<unknown>(null);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);

  const [numPages, setNumPages] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [loadingPdf, setLoadingPdf] = useState<boolean>(true);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [xRatio, setXRatio] = useState<number>(0.58);
  const [yRatio, setYRatio] = useState<number>(0.74);
  const [widthRatio, setWidthRatio] = useState<number>(0.32);
  const heightRatio = Number((widthRatio * 0.44).toFixed(4));

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const didDragRef = useRef<boolean>(false);

  const [signing, setSigning] = useState<boolean>(false);
  const [signError, setSignError] = useState<string | null>(null);
  const [signedResult, setSignedResult] = useState<{
    documentHash: string;
    signedAt: string;
    qrDataUrl?: string;
    verifyUrl?: string;
  } | null>(null);

  // Load PDF document in browser using pdfjs-dist
  useEffect(() => {
    let cancelled = false;

    async function loadPdf() {
      try {
        setLoadingPdf(true);
        setPdfError(null);
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const res = await fetch(
          `/api/documents/${documentId}/file?version=original`
        );
        if (!res.ok) {
          throw new Error("Gagal mengunduh file PDF untuk pratinjau.");
        }
        const buffer = await res.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
        });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        setCurrentPage(1);
      } catch (err) {
        if (!cancelled) {
          setPdfError(
            err instanceof Error ? err.message : "Gagal memuat preview PDF."
          );
        }
      } finally {
        if (!cancelled) setLoadingPdf(false);
      }
    }

    loadPdf();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  // Render current PDF page onto canvas
  useEffect(() => {
    let cancelled = false;

    async function renderPage() {
      const pdf = pdfDocRef.current as {
        getPage: (n: number) => Promise<{
          getViewport: (opts: { scale: number }) => {
            width: number;
            height: number;
          };
          render: (opts: {
            canvasContext: CanvasRenderingContext2D;
            viewport: unknown;
          }) => { promise: Promise<void>; cancel: () => void };
        }>;
      } | null;
      const canvas = canvasRef.current;
      if (!pdf || !canvas) return;

      try {
        renderTaskRef.current?.cancel();
      } catch {
        // Ignore cancel errors
      }

      const page = await pdf.getPage(currentPage);
      if (cancelled) return;

      const baseViewport = page.getViewport({ scale: 1 });
      const targetWidth = Math.min(760, containerRef.current?.clientWidth || 720);
      const scale = (targetWidth / baseViewport.width) * (window.devicePixelRatio || 1);
      const viewport = page.getViewport({ scale });

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(targetWidth)}px`;
      canvas.style.height = `${Math.floor(
        (targetWidth / baseViewport.width) * baseViewport.height
      )}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const task = page.render({ canvasContext: ctx, viewport });
      renderTaskRef.current = task;
      try {
        await task.promise;
      } catch {
        // Ignore cancelled render
      }
    }

    renderPage();
    return () => {
      cancelled = true;
      try {
        renderTaskRef.current?.cancel();
      } catch {
        // Ignore
      }
    };
  }, [currentPage, loadingPdf]);

  function clampPosition(nx: number, ny: number, w = widthRatio, h = heightRatio) {
    return {
      x: Math.min(Math.max(nx, 0), Math.max(0, 1 - w)),
      y: Math.min(Math.max(ny, 0), Math.max(0, 1 - h)),
    };
  }

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / rect.width;
    const clickY = (e.clientY - rect.top) / rect.height;
    const next = clampPosition(clickX - widthRatio / 2, clickY - heightRatio / 2);
    setXRatio(Number(next.x.toFixed(4)));
    setYRatio(Number(next.y.toFixed(4)));
  }

  function handleBoxPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    const overlay = e.currentTarget.parentElement;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    const pointerX = (e.clientX - rect.left) / rect.width;
    const pointerY = (e.clientY - rect.top) / rect.height;

    dragOffsetRef.current = {
      dx: pointerX - xRatio,
      dy: pointerY - yRatio,
    };
    didDragRef.current = false;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleBoxPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging) return;
    const overlay = e.currentTarget.parentElement;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    const pointerX = (e.clientX - rect.left) / rect.width;
    const pointerY = (e.clientY - rect.top) / rect.height;

    didDragRef.current = true;
    const next = clampPosition(
      pointerX - dragOffsetRef.current.dx,
      pointerY - dragOffsetRef.current.dy
    );
    setXRatio(Number(next.x.toFixed(4)));
    setYRatio(Number(next.y.toFixed(4)));
  }

  function handleBoxPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging) return;
    setIsDragging(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  }

  async function handleSignDocument() {
    if (!signatureDataUrl) {
      setSignError("Buat atau pilih tanda tangan Anda terlebih dahulu.");
      return;
    }

    setSigning(true);
    setSignError(null);
    try {
      const res = await fetch(`/api/documents/${documentId}/sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signatureDataUrl,
          pageNumber: currentPage,
          xRatio,
          yRatio,
          widthRatio,
          heightRatio,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menandatangani dokumen.");
      }
      const verifyUrl = `${window.location.origin}/verify/${documentId}`;
      const QRCode = (await import("qrcode")).default;
      const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
        width: 240,
        margin: 3,
      });

      setSignedResult({
        documentHash: data.audit.documentHash,
        signedAt: data.audit.signedAt,
        qrDataUrl,
        verifyUrl,
      });
    } catch (err) {
      setSignError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat menandatangani."
      );
    } finally {
      setSigning(false);
    }
  }

  if (initialStatus === "SIGNED" && !signedResult) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900">
          Dokumen Sudah Ditandatangani
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Dokumen <strong>{documentTitle}</strong> telah ditandatangani secara
          kriptografis dan dikunci.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href={`/api/documents/${documentId}/file?version=signed&download=1`}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" />
            Download Signed PDF
          </a>
          <Link
            href={`/verify/${documentId}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" />
            Halaman Verifikasi
          </Link>
        </div>
      </div>
    );
  }

  if (signedResult) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <ShieldCheck className="h-9 w-9" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-slate-900">
            Dokumen Berhasil Ditandatangani!
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Tanda tangan visual, QR Code verifikasi, dan hash kriptografi SHA-256
            + RSA-2048 telah disematkan pada <strong>{fileName}</strong>.
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            SHA-256 Document Hash (Signed PDF)
          </p>
          <p className="mt-1 break-all font-mono text-xs text-slate-800">
            {signedResult.documentHash}
          </p>
        </div>

        {signedResult.qrDataUrl && (
          <div className="mt-4 flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={signedResult.qrDataUrl}
              alt="QR Verifikasi Dokumen"
              className="h-36 w-36 rounded-lg border border-slate-200 bg-white p-1"
            />
            <p className="mt-2 break-all font-mono text-[11px] text-slate-500">
              {signedResult.verifyUrl}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href={`/api/documents/${documentId}/file?version=signed&download=1`}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" />
            Download Signed PDF
          </a>
          <Link
            href={`/verify/${documentId}`}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <ExternalLink className="h-4 w-4" />
            Uji di Halaman Verifikasi
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
          <div>
            <h1 className="text-lg font-bold text-slate-900">{documentTitle}</h1>
            <p className="text-xs text-slate-500">{fileName}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="rounded-lg p-1 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span>
            Halaman <strong>{currentPage}</strong> dari <strong>{numPages}</strong>
          </span>
          <button
            type="button"
            disabled={currentPage >= numPages}
            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
            className="rounded-lg p-1 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Interactive PDF Preview */}
        <div className="lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-slate-200/70 p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Move className="h-3.5 w-3.5 text-indigo-600" />
                Klik atau geser kotak tanda tangan di atas halaman PDF
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                P{currentPage} • X:{Math.round(xRatio * 100)}% • Y:
                {Math.round(yRatio * 100)}%
              </span>
            </div>

            <div
              ref={containerRef}
              className="flex justify-center overflow-auto"
            >
              {loadingPdf ? (
                <div className="flex h-[520px] w-full items-center justify-center rounded-xl bg-white text-slate-500">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
                  Memuat halaman PDF...
                </div>
              ) : pdfError ? (
                <div className="flex h-72 w-full items-center justify-center rounded-xl bg-white p-6 text-center text-sm text-rose-600">
                  {pdfError}
                </div>
              ) : (
                <div
                  onClick={handleOverlayClick}
                  className="relative inline-block cursor-crosshair select-none rounded-lg bg-white shadow-md"
                >
                  <canvas ref={canvasRef} className="block rounded-lg" />

                  {/* Draggable Signature Stamp Box */}
                  <div
                    onPointerDown={handleBoxPointerDown}
                    onPointerMove={handleBoxPointerMove}
                    onPointerUp={handleBoxPointerUp}
                    style={{
                      left: `${xRatio * 100}%`,
                      top: `${yRatio * 100}%`,
                      width: `${widthRatio * 100}%`,
                      height: `${heightRatio * 100}%`,
                    }}
                    className={`absolute flex flex-col justify-between rounded-md border-2 bg-white/90 p-1.5 shadow-sm transition-colors ${
                      isDragging
                        ? "cursor-grabbing border-indigo-600 ring-4 ring-indigo-500/20"
                        : "cursor-grab border-indigo-500 hover:border-indigo-700"
                    }`}
                  >
                    <div className="flex flex-1 items-center justify-between gap-1 overflow-hidden">
                      <div className="flex h-full flex-1 items-center justify-center overflow-hidden">
                        {signatureDataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={signatureDataUrl}
                            alt="Tanda tangan"
                            className="max-h-full max-w-full object-contain pointer-events-none"
                          />
                        ) : (
                          <span className="text-center text-[10px] font-semibold text-indigo-600">
                            Area Tanda Tangan
                          </span>
                        )}
                      </div>
                      <div className="flex aspect-square h-[82%] shrink-0 items-center justify-center rounded-xs border border-slate-200 bg-slate-50 text-slate-700">
                        <QrCode className="h-4/5 w-4/5" />
                      </div>
                    </div>

                    <div className="border-t border-slate-200 pt-0.5 text-[8px] leading-tight text-slate-600 truncate">
                      Signed by {signerName}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Signature Creator & Cryptographic Sign Controls */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">
              1. Buat Tanda Tangan
            </h2>
            <p className="mt-0.5 mb-4 text-xs text-slate-500">
              Gambar langsung, ketik nama, atau unggah gambar PNG.
            </p>
            <SignaturePadPanel
              defaultName={signerName}
              value={signatureDataUrl}
              onChange={(png) => {
                setSignatureDataUrl(png);
                setSignError(null);
              }}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                2. Ukuran & Posisi Stamp
              </h2>
              <div className="mt-3">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Lebar Kotak</span>
                  <span className="font-mono font-semibold">
                    {Math.round(widthRatio * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.18}
                  max={0.45}
                  step={0.01}
                  value={widthRatio}
                  onChange={(e) => {
                    const nextW = Number(e.target.value);
                    const nextH = Number((nextW * 0.44).toFixed(4));
                    setWidthRatio(nextW);
                    const clamped = clampPosition(xRatio, yRatio, nextW, nextH);
                    setXRatio(Number(clamped.x.toFixed(4)));
                    setYRatio(Number(clamped.y.toFixed(4)));
                  }}
                  className="mt-1.5 w-full accent-indigo-600"
                />
              </div>
            </div>

            {signError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {signError}
              </div>
            )}

            <button
              type="button"
              disabled={signing || !signatureDataUrl || loadingPdf}
              onClick={handleSignDocument}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {signing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menandatangani (RSA-2048)...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Tanda Tangani & Kunci PDF
                </>
              )}
            </button>

            <p className="text-[11px] leading-relaxed text-slate-500">
              Sistem akan menghasilkan hash SHA-256, menandatanganinya dengan
              Private Key RSA-2048 Anda, menyematkan QR Code verifikasi, serta
              mencatat Audit Trail.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
