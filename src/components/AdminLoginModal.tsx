import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import {
  ApiError,
  fetchAdminStatus,
  loginAdmin,
  setupAdminCredentials,
} from '../api';

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, username: string) => void;
}

export function AdminLoginModal({
  open,
  onClose,
  onSuccess,
}: AdminLoginModalProps) {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setChecking(true);
    setError(null);
    setUsername('');
    setPassword('');
    setShowPassword(false);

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
  }, [open]);

  if (!open) return null;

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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      className="fixed inset-0 z-40 bg-stone-950/40 backdrop-blur-xs flex items-center justify-center px-4"
    >
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-xl p-6 md:p-8 shadow-lg relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 rounded-lg bg-[#1E3A5F]/10 text-[#1E3A5F] flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>
          <span className="text-xs font-medium tracking-widest uppercase text-stone-500">
            Akses Panitia
          </span>
        </div>

        <h2
          id="admin-login-title"
          className="font-serif text-2xl font-semibold text-stone-900 mb-1.5"
        >
          {needsSetup ? 'Aktivasi Akun Admin' : 'Masuk Admin'}
        </h2>
        <p className="text-xs text-stone-500 leading-relaxed mb-6">
          {needsSetup
            ? 'Tetapkan username dan password admin untuk mengamankan hasil pemilihan dan pengelolaan kandidat.'
            : 'Masukkan username dan password admin untuk melihat hasil suara dan mengelola pemilihan.'}
        </p>

        {checking ? (
          <div className="space-y-3 py-4 animate-pulse">
            <div className="h-10 bg-stone-100 rounded-lg" />
            <div className="h-10 bg-stone-100 rounded-lg" />
            <div className="h-10 bg-stone-200 rounded-lg" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-medium text-stone-700 mb-1.5"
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
                className="w-full px-3.5 py-2.5 text-sm text-stone-900 bg-stone-50 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-stone-700 mb-1.5"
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
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm text-stone-900 bg-stone-50 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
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
                className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
              >
                {error}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162D4C] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {submitting
                  ? 'Memproses...'
                  : needsSetup
                  ? 'Aktifkan & Masuk'
                  : 'Masuk'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
