import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  addAdminCandidate,
  ApiError,
  deleteAdminCandidate,
  deleteAdminToken,
  fetchAdminResults,
  fetchAdminTokens,
  generateAdminTokens,
  reorderAdminCandidates,
  resetAllVotes,
  updateAdminCandidate,
  updateAdminConfig,
} from '../api';
import type {
  Candidate,
  CandidateTally,
  ElectionConfig,
  VoterToken,
} from '../types';

interface AdminDashboardProps {
  adminToken: string;
  onSessionExpired: () => void;
  onPublicDataChanged: () => void;
}

type AdminTab = 'results' | 'candidates' | 'settings';

export function AdminDashboard({
  adminToken,
  onSessionExpired,
  onPublicDataChanged,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('results');
  const [config, setConfig] = useState<ElectionConfig | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [tallies, setTallies] = useState<CandidateTally[]>([]);
  const [totalVotes, setTotalVotes] = useState(0);
  const [tokens, setTokens] = useState<VoterToken[]>([]);
  const [loadingResults, setLoadingResults] = useState(true);
  const [loadingTokens, setLoadingTokens] = useState(true);

  const [newCandidateName, setNewCandidateName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [candidateBusy, setCandidateBusy] = useState(false);

  const [targetInput, setTargetInput] = useState('50');
  const [tokenCountInput, setTokenCountInput] = useState('50');
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [tokenBusy, setTokenBusy] = useState(false);
  const [copiedTokens, setCopiedTokens] = useState(false);
  const [confirmResetVotes, setConfirmResetVotes] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onSessionExpired();
          return;
        }
        setErrorMsg(err.message);
      } else {
        setErrorMsg(fallback);
      }
    },
    [onSessionExpired]
  );

  const loadResults = useCallback(async () => {
    try {
      const data = await fetchAdminResults(adminToken);
      setConfig(data.config);
      setCandidates(data.candidates);
      setTallies(data.tallies);
      setTotalVotes(data.totalVotes);
      setTargetInput(String(data.config.minVoterTarget));
    } catch (err) {
      handleApiError(err, 'Gagal memuat hasil pemilihan.');
    } finally {
      setLoadingResults(false);
    }
  }, [adminToken, handleApiError]);

  const loadTokens = useCallback(async () => {
    try {
      const data = await fetchAdminTokens(adminToken);
      setTokens(data.tokens);
    } catch (err) {
      handleApiError(err, 'Gagal memuat daftar token.');
    } finally {
      setLoadingTokens(false);
    }
  }, [adminToken, handleApiError]);

  useEffect(() => {
    void loadResults();
    void loadTokens();
    const timer = window.setInterval(() => {
      void loadResults();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadResults, loadTokens]);

  const minTarget = Math.max(50, config?.minVoterTarget ?? 50);
  const targetProgress = Math.min(100, Math.round((totalVotes / minTarget) * 100));

  const showTempFeedback = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleAddCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCandidateName.trim();
    if (trimmed.length < 2 || trimmed.length > 100 || candidateBusy) return;

    setCandidateBusy(true);
    try {
      await addAdminCandidate(adminToken, trimmed);
      setNewCandidateName('');
      await loadResults();
      onPublicDataChanged();
      showTempFeedback(`Kandidat "${trimmed}" ditambahkan.`);
    } catch (err) {
      handleApiError(err, 'Gagal menambahkan kandidat.');
    } finally {
      setCandidateBusy(false);
    }
  };

  const handleSaveEditCandidate = async (candidateId: string) => {
    const trimmed = editingName.trim();
    if (trimmed.length < 2 || trimmed.length > 100 || candidateBusy) return;

    setCandidateBusy(true);
    try {
      await updateAdminCandidate(adminToken, candidateId, trimmed);
      setEditingId(null);
      setEditingName('');
      await loadResults();
      onPublicDataChanged();
      showTempFeedback('Nama kandidat diperbarui.');
    } catch (err) {
      handleApiError(err, 'Gagal mengubah nama kandidat.');
    } finally {
      setCandidateBusy(false);
    }
  };

  const handleReorderCandidate = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= candidates.length || candidateBusy) return;

    setCandidateBusy(true);
    try {
      await reorderAdminCandidates(
        adminToken,
        candidates[index].id,
        candidates[targetIndex].id
      );
      await loadResults();
      onPublicDataChanged();
    } catch (err) {
      handleApiError(err, 'Gagal mengubah urutan kandidat.');
    } finally {
      setCandidateBusy(false);
    }
  };

  const handleDeleteCandidate = async (candidateId: string, name: string) => {
    if (candidateBusy) return;
    setCandidateBusy(true);
    try {
      await deleteAdminCandidate(adminToken, candidateId);
      await loadResults();
      onPublicDataChanged();
      showTempFeedback(`Kandidat "${name}" dihapus.`);
    } catch (err) {
      handleApiError(err, 'Gagal menghapus kandidat.');
    } finally {
      setCandidateBusy(false);
    }
  };

  const patchConfig = async (patch: Partial<ElectionConfig>, msg?: string) => {
    if (settingsBusy) return;
    setSettingsBusy(true);
    try {
      const res = await updateAdminConfig(adminToken, patch);
      setConfig(res.config);
      onPublicDataChanged();
      if (msg) showTempFeedback(msg);
    } catch (err) {
      handleApiError(err, 'Gagal memperbarui pengaturan.');
    } finally {
      setSettingsBusy(false);
    }
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(targetInput, 10);
    const validTarget = Number.isNaN(parsed)
      ? 50
      : Math.min(10000, Math.max(50, parsed));
    setTargetInput(String(validTarget));
    await patchConfig(
      { minVoterTarget: validTarget },
      `Target minimal pemilih diperbarui menjadi ${validTarget} orang.`
    );
  };

  const handleGenerateTokens = async (requestedCount?: number) => {
    if (tokenBusy) return;
    const count = Math.min(
      200,
      Math.max(1, requestedCount ?? (Number.parseInt(tokenCountInput, 10) || 50))
    );
    setTokenBusy(true);
    try {
      const res = await generateAdminTokens(adminToken, count);
      await loadTokens();
      showTempFeedback(`${res.generated} token pemilih berhasil dibuat.`);
    } catch (err) {
      handleApiError(err, 'Gagal membuat token.');
    } finally {
      setTokenBusy(false);
    }
  };

  const handleDeleteToken = async (code: string) => {
    if (tokenBusy) return;
    setTokenBusy(true);
    try {
      await deleteAdminToken(adminToken, code);
      await loadTokens();
    } catch (err) {
      handleApiError(err, 'Gagal menghapus token.');
    } finally {
      setTokenBusy(false);
    }
  };

  const handleCopyAvailableTokens = async () => {
    const available = tokens.filter((t) => !t.used).map((t) => t.code);
    if (available.length === 0) return;
    await navigator.clipboard.writeText(available.join('\n'));
    setCopiedTokens(true);
    window.setTimeout(() => setCopiedTokens(false), 2500);
  };

  const handleDownloadTokensCsv = () => {
    const header = 'Kode Token,Status\n';
    const rows = tokens
      .map((t) => `${t.code},${t.used ? 'Sudah Dipakai' : 'Tersedia'}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'token-pemilih-kspm-tup-2026-2027.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportResultsCsv = () => {
    const header = 'Nama Kandidat,Jumlah Suara,Persentase\n';
    const rows = tallies
      .map(
        (t) =>
          `"${t.candidate.name.replace(/"/g, '""')}",${t.votes},${t.percentage.toFixed(1)}%`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hasil-pemilihan-presiden-kspm-tup-2026-2027.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleResetAllVotes = async () => {
    if (resetBusy || totalVotes === 0) {
      setConfirmResetVotes(false);
      return;
    }
    setResetBusy(true);
    try {
      await resetAllVotes(adminToken);
      setConfirmResetVotes(false);
      await loadResults();
      onPublicDataChanged();
      showTempFeedback('Seluruh data suara berhasil direset.');
    } catch (err) {
      handleApiError(err, 'Gagal mereset suara.');
    } finally {
      setResetBusy(false);
    }
  };

  const unusedTokensCount = tokens.filter((t) => !t.used).length;
  const usedTokensCount = tokens.length - unusedTokensCount;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header & Tab Controls */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-medium tracking-widest uppercase text-stone-500 mb-1.5">
            Panel Admin Khusus · Hasil Rahasia
          </p>
          <h1 className="font-serif text-2xl md:text-3xl font-semibold text-stone-900">
            Rekapitulasi & Manajemen Pemilihan
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-stone-200/70 rounded-lg self-start md:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'results'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Hasil Perolehan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('candidates')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'candidates'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Kandidat ({candidates.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Token & Pengaturan
          </button>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {/* TAB 1: RESULTS */}
      {activeTab === 'results' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs text-stone-500 mb-1">Total Suara Masuk</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-stone-900">
                {loadingResults ? '—' : totalVotes}
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs text-stone-500 mb-1">Target Minimal Pemilih</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-stone-900">
                {minTarget}
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs text-stone-500 mb-1">Ketercapaian Target</p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-stone-900">
                {loadingResults ? '—' : `${targetProgress}%`}
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs text-stone-500 mb-1">Status Bilik Suara</p>
              <div className="flex items-center gap-2 text-lg font-semibold text-stone-900">
                {config?.isOpen ? (
                  <>
                    <Unlock className="w-4 h-4 text-emerald-700" />
                    <span className="text-emerald-800">Dibuka</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-stone-500" />
                    <span className="text-stone-700">Ditutup</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6">
            <div className="flex items-center justify-between text-xs text-stone-600 mb-2">
              <span>Progres Partisipasi Pemilih (Minimal {minTarget} Orang)</span>
              <span className="font-mono tabular-nums font-medium text-stone-900">
                {totalVotes} / {minTarget} pemilih
              </span>
            </div>
            <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2563EB] transition-all duration-300"
                style={{ width: `${targetProgress}%` }}
              />
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6 md:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-stone-200">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  Perolehan Suara Kandidat
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Data dihitung langsung dari suara masuk. Hanya admin yang dapat melihat halaman ini.
                </p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => void loadResults()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Muat Ulang
                </button>
                <button
                  type="button"
                  onClick={handleExportResultsCsv}
                  disabled={tallies.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Hasil (CSV)
                </button>
              </div>
            </div>

            {tallies.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm text-stone-600 mb-4">
                  Belum ada kandidat yang terdaftar. Tambahkan nama kandidat di tab Kandidat.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('candidates')}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors cursor-pointer"
                >
                  Kelola Kandidat
                </button>
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {tallies.map((item, idx) => (
                  <div key={item.candidate.id} className="py-5 first:pt-6 last:pb-2">
                    <div className="flex items-baseline justify-between gap-4 mb-2.5">
                      <div className="flex items-baseline gap-3 min-w-0">
                        <span className="text-xs font-mono tabular-nums text-stone-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-base font-medium text-stone-900 truncate">
                          {item.candidate.name}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-3 shrink-0 font-mono tabular-nums">
                        <span className="text-sm font-semibold text-stone-900">
                          {item.votes} suara
                        </span>
                        <span className="text-xs text-stone-500 w-14 text-right">
                          {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#2563EB] transition-all duration-300"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CANDIDATE MANAGEMENT */}
      {activeTab === 'candidates' && (
        <div className="space-y-6">
          <div className="bg-white border border-stone-200 rounded-xl p-6 md:p-8">
            <h2 className="font-serif text-xl font-semibold text-stone-900 mb-1">
              Tambah Kandidat Presiden
            </h2>
            <p className="text-xs text-stone-500 mb-5">
              Sesuai ketentuan, bilik suara hanya menampilkan nama kandidat saja tanpa foto atau keterangan tambahan.
            </p>
            <form onSubmit={handleAddCandidate} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newCandidateName}
                onChange={(e) => setNewCandidateName(e.target.value)}
                placeholder="Nama lengkap kandidat (2–100 karakter)"
                minLength={2}
                maxLength={100}
                required
                className="flex-1 px-4 py-2.5 text-sm text-stone-900 bg-stone-50 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
              <button
                type="submit"
                disabled={candidateBusy || newCandidateName.trim().length < 2}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Kandidat
              </button>
            </form>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6 md:p-8">
            <h3 className="font-serif text-lg font-semibold text-stone-900 mb-4">
              Daftar Kandidat Aktif
            </h3>

            {candidates.length === 0 ? (
              <p className="text-sm text-stone-500 py-6 text-center">
                Belum ada kandidat yang ditambahkan.
              </p>
            ) : (
              <div className="divide-y divide-stone-100">
                {candidates.map((c, index) => (
                  <div
                    key={c.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    {editingId === c.id ? (
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          maxLength={100}
                          className="flex-1 px-3 py-1.5 text-sm text-stone-900 bg-stone-50 border border-stone-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEditCandidate(c.id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-[#2563EB] rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-stone-600 bg-stone-100 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xs font-mono tabular-nums text-stone-400">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span className="text-sm md:text-base font-medium text-stone-900 truncate">
                            {c.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Naikkan urutan"
                            disabled={index === 0 || candidateBusy}
                            onClick={() => handleReorderCandidate(index, -1)}
                            className="p-2 text-stone-500 hover:text-stone-900 disabled:opacity-30 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Turunkan urutan"
                            disabled={index === candidates.length - 1 || candidateBusy}
                            onClick={() => handleReorderCandidate(index, 1)}
                            className="p-2 text-stone-500 hover:text-stone-900 disabled:opacity-30 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Ubah nama kandidat"
                            onClick={() => {
                              setEditingId(c.id);
                              setEditingName(c.name);
                            }}
                            className="p-2 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Hapus kandidat"
                            disabled={candidateBusy}
                            onClick={() => handleDeleteCandidate(c.id, c.name)}
                            className="p-2 text-stone-500 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SETTINGS & 50+ VOTER TOKENS */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <div className="bg-white border border-stone-200 rounded-xl p-6 md:p-8 space-y-6">
            <div>
              <h2 className="font-serif text-xl font-semibold text-stone-900 mb-1">
                Pengaturan Pemilihan
              </h2>
              <p className="text-xs text-stone-500">
                Kendalikan status bilik suara, kuota minimal 50 pemilih, dan mode verifikasi pemilih.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-stone-200">
              <div>
                <p className="text-sm font-medium text-stone-900">
                  Status Pemungutan Suara
                </p>
                <p className="text-xs text-stone-500 mt-0.5">
                  {config?.isOpen
                    ? 'Saat ini pemilih dapat langsung masuk dan mengirimkan suaranya secara anonim.'
                    : 'Bilik suara sedang ditutup untuk pemilih.'}
                </p>
              </div>
              <button
                type="button"
                disabled={settingsBusy}
                onClick={() =>
                  patchConfig({ isOpen: !(config?.isOpen ?? true) })
                }
                className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  config?.isOpen
                    ? 'bg-stone-900 text-white hover:bg-stone-800'
                    : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                }`}
              >
                {config?.isOpen ? 'Tutup Bilik Suara' : 'Buka Bilik Suara'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-stone-200">
              <div>
                <p className="text-sm font-medium text-stone-900">
                  Wajib Token Pemilih Unik
                </p>
                <p className="text-xs text-stone-500 mt-0.5">
                  {config?.requireToken
                    ? 'Pemilih anonim wajib memasukkan 1 token unik sekali pakai tanpa perlu login.'
                    : 'Mode terbuka anonim: siapa saja dapat langsung memilih 1 kali per perangkat tanpa perlu login (kapasitas 50+ pemilih).'}
                </p>
              </div>
              <button
                type="button"
                disabled={settingsBusy}
                onClick={() =>
                  patchConfig({ requireToken: !(config?.requireToken ?? false) })
                }
                className="px-4 py-2 text-xs font-medium text-stone-800 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {config?.requireToken ? 'Nonaktifkan Token' : 'Aktifkan Mode Token'}
              </button>
            </div>

            <form
              onSubmit={handleSaveTarget}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-4 border-t border-stone-200"
            >
              <div>
                <label
                  htmlFor="min-voter-target"
                  className="block text-sm font-medium text-stone-900"
                >
                  Target Minimal Pemilih (minimal 50 orang)
                </label>
                <p className="text-xs text-stone-500 mt-0.5">
                  Menentukan target partisipasi minimal di dashboard admin.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="min-voter-target"
                  type="number"
                  min={50}
                  max={10000}
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="w-28 px-3 py-2 text-sm font-mono tabular-nums text-stone-900 bg-stone-50 border border-stone-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="submit"
                  disabled={settingsBusy}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Simpan Target
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6 md:p-8 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  Generator Token Pemilih (50+ Pemilih)
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Buat kode akses sekali pakai untuk dibagikan kepada 50+ anggota KSPM TUP jika mode token diaktifkan.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-stone-600 font-mono tabular-nums shrink-0">
                <span>Total: {tokens.length}</span>
                <span aria-hidden="true">·</span>
                <span>Tersedia: {unusedTokensCount}</span>
                <span aria-hidden="true">·</span>
                <span>Terpakai: {usedTokensCount}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <input
                type="number"
                min={1}
                max={200}
                value={tokenCountInput}
                onChange={(e) => setTokenCountInput(e.target.value)}
                aria-label="Jumlah token"
                className="w-24 px-3 py-2 text-sm font-mono tabular-nums text-stone-900 bg-stone-50 border border-stone-300 rounded-lg"
              />
              <button
                type="button"
                disabled={tokenBusy}
                onClick={() => handleGenerateTokens()}
                className="px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {tokenBusy ? 'Membuat Token...' : 'Buat Token'}
              </button>
              <button
                type="button"
                disabled={tokenBusy}
                onClick={() => handleGenerateTokens(50)}
                className="px-3 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                +50 Token
              </button>
              <button
                type="button"
                disabled={tokenBusy}
                onClick={() => handleGenerateTokens(100)}
                className="px-3 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                +100 Token
              </button>

              {tokens.length > 0 && (
                <div className="flex items-center gap-2 sm:ml-auto">
                  <button
                    type="button"
                    onClick={handleCopyAvailableTokens}
                    disabled={unusedTokensCount === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedTokens ? 'Tersalin' : 'Salin Tersedia'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTokensCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh CSV
                  </button>
                </div>
              )}
            </div>

            {!loadingTokens && tokens.length > 0 && (
              <div className="border border-stone-200 rounded-lg overflow-hidden">
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-stone-50 border-b border-stone-200 sticky top-0">
                      <tr>
                        <th className="px-4 py-2.5 text-xs font-medium text-stone-500">
                          Kode Token
                        </th>
                        <th className="px-4 py-2.5 text-xs font-medium text-stone-500">
                          Status
                        </th>
                        <th className="px-4 py-2.5 text-xs font-medium text-stone-500 text-right">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 text-sm">
                      {tokens.map((t) => (
                        <tr key={t.id} className="hover:bg-stone-50/70">
                          <td className="px-4 py-2.5 font-mono text-xs text-stone-900">
                            {t.code}
                          </td>
                          <td className="px-4 py-2.5 text-xs">
                            <span
                              className={
                                t.used ? 'text-stone-400' : 'text-emerald-700 font-medium'
                              }
                            >
                              {t.used ? 'Sudah Dipakai' : 'Tersedia'}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              disabled={tokenBusy}
                              onClick={() => handleDeleteToken(t.code)}
                              aria-label={`Hapus token ${t.code}`}
                              className="p-1 text-stone-400 hover:text-red-700 rounded transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6 md:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                Reset Data Suara Masuk
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Menghapus seluruh suara yang masuk saat ini ({totalVotes} suara). Gunakan hanya jika ingin mengulang pemilihan dari awal.
              </p>
            </div>
            {!confirmResetVotes ? (
              <button
                type="button"
                disabled={totalVotes === 0 || resetBusy}
                onClick={() => setConfirmResetVotes(true)}
                className="px-4 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset Suara
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={resetBusy}
                  onClick={() => setConfirmResetVotes(false)}
                  className="px-3 py-2 text-xs font-medium text-stone-600 bg-stone-100 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={resetBusy}
                  onClick={handleResetAllVotes}
                  className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {resetBusy ? 'Menghapus...' : 'Ya, Hapus Semua Suara'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
