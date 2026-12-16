"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  Hash,
  KeyRound,
  ShieldAlert,
  UserCheck,
} from "lucide-react";

export interface VerificationResultData {
  status: "VALID" | "TAMPERED" | "NOT_FOUND";
  isValid: boolean;
  hashMatches: boolean;
  signatureValid: boolean;
  uploadedHash: string;
  expectedHash?: string;
  message?: string;
  document?: {
    id: string;
    title: string;
    fileName: string;
    fileSize: number;
    status: string;
    originalHash: string;
    createdAt: string;
  };
  audit?: {
    id: string;
    signerName: string;
    signerEmail: string;
    publicKey: string;
    ipAddress: string;
    documentHash: string;
    signature: string;
    pageNumber: number;
    signedAt: string;
  };
}

export function VerifyResultCard({ result }: { result: VerificationResultData }) {
  const isValid = result.status === "VALID";
  const isTampered = result.status === "TAMPERED";

  return (
    <div className="space-y-5">
      <div
        className={`rounded-2xl border p-6 shadow-xs ${
          isValid
            ? "border-emerald-200 bg-emerald-50"
            : isTampered
              ? "border-rose-200 bg-rose-50"
              : "border-amber-200 bg-amber-50"
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${
              isValid
                ? "bg-emerald-600 text-white"
                : isTampered
                  ? "bg-rose-600 text-white"
                  : "bg-amber-500 text-white"
            }`}
          >
            {isValid ? (
              <CheckCircle2 className="h-8 w-8" />
            ) : isTampered ? (
              <ShieldAlert className="h-8 w-8" />
            ) : (
              <AlertTriangle className="h-8 w-8" />
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wide uppercase ${
                  isValid
                    ? "bg-emerald-100 text-emerald-800"
                    : isTampered
                      ? "bg-rose-100 text-rose-800"
                      : "bg-amber-100 text-amber-800"
                }`}
              >
                {isValid
                  ? "VALID"
                  : isTampered
                    ? "INVALID / TAMPERED"
                    : "TIDAK TERDAFTAR"}
              </span>
            </div>
            <h3
              className={`mt-1 text-xl font-bold ${
                isValid
                  ? "text-emerald-950"
                  : isTampered
                    ? "text-rose-950"
                    : "text-amber-950"
              }`}
            >
              {isValid
                ? "VALID (Dokumen Asli & Utuh)"
                : isTampered
                  ? "INVALID / TAMPERED (Dokumen Telah Diubah)"
                  : "Dokumen Tidak Ditemukan"}
            </h3>
            <p
              className={`mt-1 text-sm ${
                isValid
                  ? "text-emerald-800"
                  : isTampered
                    ? "text-rose-800"
                    : "text-amber-800"
              }`}
            >
              {isValid
                ? "Hash SHA-256 cocok persis dan tanda tangan kriptografi RSA-2048 tervalidasi menggunakan Public Key penanda tangan."
                : isTampered
                  ? "Peringatan! Hash SHA-256 file yang diunggah tidak cocok dengan catatan penandatanganan. File telah dimodifikasi setelah ditandatangani."
                  : result.message ||
                    "File PDF ini tidak cocok dengan catatan tanda tangan digital manapun."}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-white/80 p-3.5 border border-black/5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              SHA-256 File Diunggah
            </p>
            <p className="mt-1 break-all font-mono text-xs text-slate-900">
              {result.uploadedHash}
            </p>
          </div>
          {result.expectedHash && (
            <div className="rounded-xl bg-white/80 p-3.5 border border-black/5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                SHA-256 Tercatat (Database)
              </p>
              <p className="mt-1 break-all font-mono text-xs text-slate-900">
                {result.expectedHash}
              </p>
            </div>
          )}
        </div>
      </div>

      {result.document && result.audit && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h4 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Detail Audit Trail Kriptografi
          </h4>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Dokumen</p>
                <p className="truncate text-sm font-semibold text-slate-900">
                  {result.document.title}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {result.document.fileName} • Halaman #{result.audit.pageNumber}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  Penanda Tangan
                </p>
                <p className="truncate text-sm font-semibold text-slate-900">
                  {result.audit.signerName}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {result.audit.signerEmail}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Waktu Penandatanganan
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {new Date(result.audit.signedAt).toLocaleString("id-ID", {
                    dateStyle: "long",
                    timeStyle: "medium",
                  })}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
              <Globe className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p className="text-xs font-medium text-slate-500">IP Address</p>
                <p className="font-mono text-sm font-semibold text-slate-900">
                  {result.audit.ipAddress}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Hash className="h-3.5 w-3.5 text-indigo-600" />
                RSA-2048 Digital Signature (Base64)
              </div>
              <p className="mt-1.5 break-all font-mono text-[11px] leading-relaxed text-slate-700">
                {result.audit.signature}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                Signer Public Key (RSA-2048 SPKI)
              </div>
              <pre className="mt-1.5 max-h-32 overflow-auto font-mono text-[11px] leading-relaxed text-slate-700">
                {result.audit.publicKey}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
