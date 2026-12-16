"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileCheck2, Loader2, Search, UploadCloud } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import {
  VerifyResultCard,
  type VerificationResultData,
} from "@/components/VerifyResultCard";

export default function VerifyPublicPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [docIdInput, setDocIdInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationResultData | null>(null);

  async function handleVerifyFile(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/verify", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memverifikasi PDF.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  function handleLookupById(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = docIdInput.trim();
    if (!cleaned) return;
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xs">
            <FileCheck2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
            Verifikasi Keaslian Dokumen PDF
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Unggah file PDF bertanda tangan untuk menghitung ulang hash SHA-256
            dan memvalidasi tanda tangan RSA-2048 terhadap registri kami.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <form
            onSubmit={handleVerifyFile}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:col-span-2"
          >
            <h2 className="text-sm font-bold text-slate-900">
              1. Unggah File PDF
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              File diperiksa secara kriptografis tanpa mengubah isinya.
            </p>

            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
              <UploadCloud className="h-8 w-8 text-indigo-600" />
              <span className="mt-2 text-sm font-semibold text-slate-800">
                {file ? file.name : "Klik untuk memilih file PDF"}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Format PDF hasil tanda tangan SignVault
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setError(null);
                }}
                className="hidden"
              />
            </label>

            {error && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!file || loading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:bg-slate-300"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menghitung SHA-256 & Verifikasi RSA...
                </>
              ) : (
                <>
                  <FileCheck2 className="h-4 w-4" />
                  Verifikasi File Sekarang
                </>
              )}
            </button>
          </form>

          <form
            onSubmit={handleLookupById}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                2. Cek via Document ID
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Masukkan ID dokumen atau pindai QR Code pada PDF untuk melihat
                catatan audit trail.
              </p>
              <input
                type="text"
                value={docIdInput}
                onChange={(e) => setDocIdInput(e.target.value)}
                placeholder="UUID dokumen..."
                className="mt-4 w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!docIdInput.trim()}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              Buka Halaman Audit
            </button>
          </form>
        </div>

        {result && (
          <div className="mt-8">
            <VerifyResultCard result={result} />
          </div>
        )}
      </main>
    </div>
  );
}
