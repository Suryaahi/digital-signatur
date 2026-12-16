"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  FileCheck2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  X,
} from "lucide-react";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  publicKey: string;
}

export function Navbar({ initialUser }: { initialUser?: AuthUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [fetchedUser, setFetchedUser] = useState<AuthUser | null>(null);
  const [loggedOut, setLoggedOut] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const user = loggedOut
    ? null
    : initialUser !== undefined
      ? initialUser
      : fetchedUser;

  useEffect(() => {
    if (initialUser !== undefined) {
      return;
    }
    let active = true;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) setFetchedUser(data.user);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialUser, pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setLoggedOut(true);
    setFetchedUser(null);
    router.push("/login");
    router.refresh();
  }

  async function copyPublicKey() {
    if (!user?.publicKey) return;
    await navigator.clipboard.writeText(user.publicKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link
              href={user ? "/dashboard" : "/"}
              className="flex items-center gap-2.5 text-slate-900"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="block text-base font-bold tracking-tight">
                  SignVault
                </span>
                <span className="block text-[11px] font-medium text-slate-500">
                  RSA-2048 Digital Signature
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              {user && (
                <Link
                  href="/dashboard"
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    pathname.startsWith("/dashboard") ||
                    pathname.startsWith("/documents")
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
              )}
              <Link
                href="/verify"
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  pathname.startsWith("/verify")
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <FileCheck2 className="h-4 w-4" />
                Verifikasi Publik
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowKeyModal(true)}
                  className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 sm:flex"
                  title="Lihat RSA-2048 Public Key"
                >
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                  Public Key
                </button>

                <div className="hidden text-right sm:block">
                  <p className="text-sm font-semibold text-slate-900">
                    {user.name}
                  </p>
                  <p className="text-xs text-slate-500">{user.email}</p>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Keluar</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/verify"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 md:hidden"
                >
                  Verifikasi
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
                >
                  Daftar
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {showKeyModal && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    RSA-2048 Public Key
                  </h3>
                  <p className="text-xs text-slate-500">
                    Digunakan untuk verifikasi tanda tangan milik {user.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <pre className="mt-4 max-h-60 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-400">
              {user.publicKey}
            </pre>

            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Private Key Anda tersimpan terenkripsi (AES-256-GCM) di server.
              </p>
              <button
                type="button"
                onClick={copyPublicKey}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Salin Public Key
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
