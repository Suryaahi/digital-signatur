"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Clock,
  FileCheck2,
  FileText,
  Globe,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
  UserCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import {
  VerifyResultCard,
  type VerificationResultData,
} from "@/components/VerifyResultCard";

interface PublicDocumentDetail {
  id: string;
  title: string;
  fileName: string;
  fileSize: number;
  status: string;
  originalHash: string;
  createdAt: string;
  audits: {
    id: string;
    signerName: string;
    ipAddress: string;
    documentHash: string;
    signature: string;
    pageNumber: number;
    signedAt: string;
    signer: {
      email: string;
      publicKey: string;
    };
  }[];
}

export default function VerifyDocumentByIdPage() {
  const params = useParams<{ documentId: string }>();
  const documentId = params.documentId;

  const [doc, setDoc] = useState<PublicDocumentDetail | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [docError, setDocError] = useState<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] =
    useState<VerificationResultData | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/verify/${encodeURIComponent(documentId)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Dokumen tidak ditemukan.");
        return data.document as PublicDocumentDetail;
      })
      .then((d) => {
        if (active) setDoc(d);
      })
      .catch((err) => {
        if (active)
          setDocError(
            err instanceof Error ? err.message : "Dokumen tidak ditemukan."
          );
      })
      .finally(() => {
        if (active) setLoadingDoc(false);
      });
    return () => {
      active = false;
    };
  }, [documentId]);

  async function handleVerifyFile(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setVerifying(true);
    setVerifyError(null);
    setVerifyResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`/api/verify/${encodeURIComponent(documentId)}`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memverifikasi file.");
      setVerifyResult(data);
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setVerifying(false);
    }
  }

  const latestAudit = doc?.audits?.[0];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            href="/verify"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Portal Verifikasi Publik
          </Link>
        </div>

        {loadingDoc ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
            Memuat catatan sertifikat dokumen...
          </div>
        ) : docError || !doc ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
            <h1 className="mt-3 text-xl font-bold text-rose-950">
              Dokumen Tidak Ditemukan
            </h1>
            <p className="mt-1 text-sm text-rose-800">
              {docError || "ID dokumen tidak terdaftar di sistem."}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Registered Audit Info */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                      doc.status === "SIGNED"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        doc.status === "SIGNED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      Status Registri: {doc.status}
                    </span>
                    <h1 className="mt-1 text-xl font-bold text-slate-900">
                      {doc.title}
                    </h1>
                    <p className="text-xs text-slate-500">
                      {doc.fileName} • ID:{" "}
                      <span className="font-mono">{doc.id}</span>
                    </p>
                  </div>
                </div>
              </div>

              {latestAudit ? (
                <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
                      <UserCheck className="mt-0.5 h-4 w-4 text-indigo-600" />
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">
                          Penanda Tangan
                        </p>
                        <p className="text-sm font-semibold text-slate-900">
                          {latestAudit.signerName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {latestAudit.signer.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
                      <Clock className="mt-0.5 h-4 w-4 text-indigo-600" />
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">
                          Waktu Penandatanganan
                        </p>
                        <p className="text-sm font-semibold text-slate-900">
                          {new Date(latestAudit.signedAt).toLocaleString("id-ID", {
                            dateStyle: "long",
                            timeStyle: "medium",
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
                      <Globe className="mt-0.5 h-4 w-4 text-indigo-600" />
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">
                          IP Address Penanda Tangan
                        </p>
                        <p className="font-mono text-sm font-semibold text-slate-900">
                          {latestAudit.ipAddress}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
                      <FileText className="mt-0.5 h-4 w-4 text-indigo-600" />
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">
                          Lokasi Tanda Tangan
                        </p>
                        <p className="text-sm font-semibold text-slate-900">
                          Halaman #{latestAudit.pageNumber}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Registered SHA-256 Hash (Signed PDF)
                    </p>
                    <p className="mt-1 break-all font-mono text-xs text-slate-800">
                      {latestAudit.documentHash}
                    </p>
                  </div>

                  <details className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                      Lihat Public Key & Signature Base64
                    </summary>
                    <div className="mt-3 space-y-3">
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500">
                          RSA Signature (Base64):
                        </p>
                        <p className="mt-1 break-all font-mono text-[11px] text-slate-700">
                          {latestAudit.signature}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500">
                          Signer RSA-2048 Public Key:
                        </p>
                        <pre className="mt-1 max-h-36 overflow-auto font-mono text-[11px] text-slate-700">
                          {latestAudit.signer.publicKey}
                        </pre>
                      </div>
                    </div>
                  </details>
                </div>
              ) : (
                <p className="mt-4 text-sm text-amber-700">
                  Dokumen ini masih berstatus DRAFT dan belum ditandatangani.
                </p>
              )}
            </div>

            {/* File Integrity Upload Check */}
            {latestAudit && (
              <form
                onSubmit={handleVerifyFile}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <h2 className="text-base font-bold text-slate-900">
                  Uji Integritas File PDF
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Unggah salinan file PDF yang Anda miliki untuk memastikan
                  file tersebut 100% identik dan belum diubah sejak ditandatangani.
                </p>

                <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
                  <UploadCloud className="h-7 w-7 text-indigo-600" />
                  <span className="mt-2 text-sm font-semibold text-slate-800">
                    {file ? file.name : "Pilih file PDF untuk diuji"}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => {
                      setFile(e.target.files?.[0] ?? null);
                      setVerifyError(null);
                    }}
                    className="hidden"
                  />
                </label>

                {verifyError && (
                  <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {verifyError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!file || verifying}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:bg-slate-300"
                >
                  {verifying ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Memverifikasi Integritas...
                    </>
                  ) : (
                    <>
                      <FileCheck2 className="h-4 w-4" />
                      Verifikasi Keaslian File
                    </>
                  )}
                </button>
              </form>
            )}

            {verifyResult && <VerifyResultCard result={verifyResult} />}
          </div>
        )}
      </main>
    </div>
  );
}
