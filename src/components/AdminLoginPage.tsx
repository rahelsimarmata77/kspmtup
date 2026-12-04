import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import {
  ApiError,
  fetchAdminStatus,
  loginAdmin,
  setupAdminCredentials,
} from '../api';

interface AdminLoginPageProps {
  onSuccess: (token: string, username: string) => void;
  onBackToBallot: () => void;
}

export function AdminLoginPage({
  onSuccess,
  onBackToBallot,
}: AdminLoginPageProps) {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setChecking(true);
    setError(null);

    fetchAdminStatus()
      .then((res) => {
        if (!active) return;
        setNeedsSetup(res.needsSetup);
      })
      .catch(() => {
        if (!active) return;
        setNeedsSetup(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = needsSetup
        ? await setupAdminCredentials(username.trim(), password)
        : await loginAdmin(username.trim(), password);
      onSuccess(res.token, res.username);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409 && needsSetup) {
          setNeedsSetup(false);
        }
        setError(err.message);
      } else {
        setError('Gagal memproses login admin.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-8 h-8 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>
          <span className="text-xs font-medium text-slate-500">
            Akses Khusus Admin · KSPM TUP
          </span>
        </div>

        <h1 className="text-2xl font-bold text-slate-900 mb-1.5">
          {needsSetup ? 'Aktivasi Akun Admin' : 'Masuk Admin'}
        </h1>
        <p className="text-xs text-slate-500 leading-relaxed mb-6">
          {needsSetup
            ? 'Tetapkan username dan password admin untuk mengelola kandidat dan melihat hasil voting.'
            : 'Masukkan username dan password admin untuk melihat hasil perolehan suara.'}
        </p>

        {checking ? (
          <div className="space-y-3 py-4 animate-pulse">
            <div className="h-10 bg-slate-100 rounded-xl" />
            <div className="h-10 bg-slate-100 rounded-xl" />
            <div className="h-11 bg-slate-200 rounded-xl" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Username Admin
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
            >
              {submitting
                ? 'Memproses...'
                : needsSetup
                ? 'Aktifkan & Masuk'
                : 'Masuk Admin'}
            </button>

            <button
              type="button"
              onClick={onBackToBallot}
              className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              Kembali ke Bilik Suara
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
