"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  PenLine,
  Plus,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";

interface AuditSummary {
  id: string;
  signerName: string;
  ipAddress: string;
  documentHash: string;
  signedAt: string;
  pageNumber: number;
}

interface DocumentItem {
  id: string;
  title: string;
  fileName: string;
  fileSize: number;
  originalHash: string;
  status: "DRAFT" | "SIGNED";
  createdAt: string;
  updatedAt: string;
  audits: AuditSummary[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DashboardPage() {
  const router = useRouter();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showUpload, setShowUpload] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await fetch("/api/documents");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat dokumen.");
      setDocuments(data.documents || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    fetch("/api/documents")
      .then(async (res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal memuat dokumen.");
        return data.documents || [];
      })
      .then((docs) => {
        if (active && docs) setDocuments(docs);
      })
      .catch((err) => {
        if (active)
          setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile) {
      setUploadError("Pilih file PDF terlebih dahulu.");
      return;
    }
    if (uploadFile.size > 10 * 1024 * 1024) {
      setUploadError("Ukuran file melebihi batas 10MB.");
      return;
    }

    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      if (uploadTitle.trim()) {
        formData.append("title", uploadTitle.trim());
      }

      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah PDF.");

      setShowUpload(false);
      setUploadTitle("");
      setUploadFile(null);
      await fetchDocuments();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Gagal mengunggah PDF.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      if (res.ok) {
        setDocuments((prev) => prev.filter((d) => d.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  const draftCount = documents.filter((d) => d.status === "DRAFT").length;
  const signedCount = documents.filter((d) => d.status === "SIGNED").length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Dashboard Dokumen
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Unggah PDF, tanda tangani secara kriptografis, dan pantau statusnya.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowUpload(true);
              setUploadError(null);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Upload PDF (Maks. 10MB)
          </button>
        </div>

        {/* Summary Stats */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Dokumen
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {documents.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
              Menunggu Tanda Tangan (DRAFT)
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {draftCount}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              Ditandatangani (SIGNED)
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {signedCount}
            </p>
          </div>
        </div>

        {/* Documents List */}
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-sm font-bold text-slate-900">Daftar Dokumen</h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16 text-sm text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
              Memuat daftar dokumen...
            </div>
          ) : error ? (
            <div className="p-6 text-center text-sm text-rose-600">{error}</div>
          ) : documents.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                Belum ada dokumen
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Klik tombol &ldquo;Upload PDF&rdquo; untuk mengunggah dokumen pertama Anda.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {documents.map((doc) => {
                const isSigned = doc.status === "SIGNED";
                const latestAudit = doc.audits[0];
                return (
                  <div
                    key={doc.id}
                    className="flex flex-col gap-4 px-6 py-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isSigned
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-amber-50 text-amber-600"
                        }`}
                      >
                        {isSigned ? (
                          <ShieldCheck className="h-5 w-5" />
                        ) : (
                          <FileText className="h-5 w-5" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-bold text-slate-900">
                            {doc.title}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              isSigned
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {isSigned ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <Clock className="h-3 w-3" />
                            )}
                            {doc.status}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {doc.fileName} • {formatBytes(doc.fileSize)} •{" "}
                          {new Date(doc.createdAt).toLocaleDateString("id-ID", {
                            dateStyle: "medium",
                          })}
                        </p>
                        {latestAudit ? (
                          <p className="mt-1 font-mono text-[11px] text-slate-400 truncate">
                            SHA-256: {latestAudit.documentHash.slice(0, 28)}...
                          </p>
                        ) : (
                          <p className="mt-1 font-mono text-[11px] text-slate-400 truncate">
                            Orig Hash: {doc.originalHash.slice(0, 28)}...
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isSigned ? (
                        <Link
                          href={`/documents/${doc.id}/sign`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                        >
                          <PenLine className="h-3.5 w-3.5" />
                          Tanda Tangani
                        </Link>
                      ) : (
                        <>
                          <a
                            href={`/api/documents/${doc.id}/file?version=signed&download=1`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download PDF
                          </a>
                          <Link
                            href={`/verify/${doc.id}`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Verifikasi
                          </Link>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={deletingId === doc.id}
                        onClick={() => handleDelete(doc.id)}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                        title="Hapus dokumen"
                      >
                        {deletingId === doc.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Upload Dokumen PDF
              </h3>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="mt-4 space-y-4">
              {uploadError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {uploadError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Judul Dokumen (Opsional)
                </label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Contoh: Kontrak Kerjasama Q4"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
                <UploadCloud className="h-8 w-8 text-indigo-600" />
                <span className="mt-2 text-sm font-semibold text-slate-800">
                  {uploadFile ? uploadFile.name : "Pilih file PDF"}
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  {uploadFile
                    ? formatBytes(uploadFile.size)
                    : "Maksimal ukuran file 10MB"}
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    const selected = e.target.files?.[0] ?? null;
                    setUploadFile(selected);
                    setUploadError(null);
                  }}
                  className="hidden"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uploading || !uploadFile}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-indigo-300"
                >
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Unggah PDF
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
