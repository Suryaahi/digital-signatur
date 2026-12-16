import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  KeyRound,
  Lock,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1">
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
              <ShieldCheck className="h-4 w-4" />
              SHA-256 Integrity + RSA-2048 Cryptography
            </div>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Sistem Tanda Tangan Digital dengan Verifikasi Kriptografi
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              Unggah dokumen PDF, letakkan tanda tangan secara interaktif, kunci
              integritas dokumen dengan pasangan kunci RSA-2048, dan verifikasi
              keasliannya kapan saja melalui QR Code atau portal verifikasi publik.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                Buka Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/verify"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
              >
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
                Verifikasi Dokumen
              </Link>
            </div>
          </div>

          <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <KeyRound className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Kunci RSA-2048 Otomatis
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Setiap pengguna mendapat pasangan Public Key & Private Key
                RSA-2048 saat mendaftar. Private Key disimpan terenkripsi dengan
                AES-256-GCM.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Interactive PDF Signer
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Gambar tanda tangan di canvas, ketik dengan font tulisan tangan,
                atau unggah PNG lalu tempatkan langsung pada halaman dan koordinat
                PDF.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:col-span-2 lg:col-span-1">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <QrCode className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                QR Code & Audit Trail
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Setiap dokumen bertanda tangan disisipi QR Code verifikasi
                publik dan mencatat timestamp, IP address, hash SHA-256, serta
                signature.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
