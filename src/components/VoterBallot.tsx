import { useState } from 'react';
import { Check, Lock, ShieldCheck } from 'lucide-react';
import { ApiError, submitAnonymousVote } from '../api';
import type { Candidate, ElectionConfig } from '../types';

interface VoterBallotProps {
  voterId: string;
  config: ElectionConfig | null;
  candidates: Candidate[];
  hasVoted: boolean;
  loadingState: boolean;
  onVoteRecorded: () => void;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function VoterBallot({
  voterId,
  config,
  candidates,
  hasVoted,
  loadingState,
  onVoteRecorded,
}: VoterBallotProps) {
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedCandidate = candidates.find((c) => c.id === selectedCandidateId) ?? null;
  const receiptCode = voterId.slice(2, 10).toUpperCase();

  const handleRequestConfirm = () => {
    setErrorMessage(null);
    if (!selectedCandidate) {
      setErrorMessage('Silakan pilih salah satu nama kandidat terlebih dahulu.');
      return;
    }
    if (config?.requireToken) {
      const normalized = tokenInput.trim().toUpperCase();
      if (normalized.length < 4 || normalized.length > 64 || !VALID_ID_REGEX.test(normalized)) {
        setErrorMessage('Masukkan kode token pemilih yang valid (4–64 karakter huruf/angka).');
        return;
      }
    }
    setConfirming(true);
  };

  const handleSubmitVote = async () => {
    if (!selectedCandidate || submitting) return;

    setSubmitting(true);
    setErrorMessage(null);

    const normalizedToken = config?.requireToken ? tokenInput.trim().toUpperCase() : '';

    try {
      await submitAnonymousVote({
        voterId,
        candidateId: selectedCandidate.id,
        tokenCode: normalizedToken,
      });
      onVoteRecorded();
      setConfirming(false);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Gagal mengirim suara. Pastikan koneksi stabil dan Anda belum pernah memilih.');
      }
      setConfirming(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingState) {
    return (
      <div className="w-full max-w-lg mx-auto">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-4 animate-pulse">
          <div className="h-4 w-36 bg-slate-200 rounded" />
          <div className="h-7 w-4/5 bg-slate-200 rounded" />
          <div className="pt-3 space-y-3">
            <div className="h-14 w-full bg-slate-100 rounded-xl" />
            <div className="h-14 w-full bg-slate-100 rounded-xl" />
          </div>
          <div className="h-12 w-full bg-slate-200 rounded-xl mt-4" />
        </div>
      </div>
    );
  }

  if (hasVoted) {
    return (
      <div className="w-full max-w-lg mx-auto">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 sm:p-10 text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mb-5">
            <Check className="w-7 h-7" strokeWidth={2.5} />
          </div>
          <p className="text-xs font-medium text-slate-500 mb-2">
            Pemilihan Presiden KSPM TUP · 2026/2027
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3">
            Suara Anda Telah Masuk
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
            Terima kasih telah berpartisipasi. Pilihan Anda tersimpan secara anonim dan hasil pemilihan hanya dapat dilihat oleh admin.
          </p>

          <div className="mt-7 pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-slate-400" />
              Anonim · 1 pemilih 1 suara
            </span>
            <span className="font-mono tabular-nums text-slate-400">
              ID Bukti: {receiptCode}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (!config || !config.isOpen) {
    return (
      <div className="w-full max-w-lg mx-auto">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 sm:p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center mb-5">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">
            Pemungutan Suara Ditutup
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
            Pemilihan Presiden KSPM TUP Periode 2026/2027 sedang ditutup atau belum dibuka oleh panitia.
          </p>
        </div>
      </div>
    );
  }

  if (candidates.length === 0) {
    return (
      <div className="w-full max-w-lg mx-auto">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 sm:p-10 text-center">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">
            Daftar Kandidat Belum Tersedia
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
            Panitia pemilihan KSPM TUP belum menambahkan nama kandidat Presiden periode 2026/2027.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
        {/* Clean Card Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 mb-2">
            <span>KSPM TUP · Periode 2026/2027</span>
            <span>Pilih 1 kandidat</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight leading-snug">
            Pemilihan Presiden KSPM TUP
          </h1>
        </div>

        {/* Optional Single-Use Voter Token Field */}
        {config.requireToken && (
          <div className="mb-5 pb-5 border-b border-slate-100">
            <label
              htmlFor="voter-token"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Kode Token Pemilih
            </label>
            <input
              id="voter-token"
              type="text"
              value={tokenInput}
              onChange={(e) => {
                setTokenInput(e.target.value.toUpperCase());
                setErrorMessage(null);
              }}
              placeholder="Contoh: KSPM-2601"
              maxLength={64}
              disabled={confirming || submitting}
              className="w-full px-4 py-2.5 text-sm font-mono uppercase tracking-wider text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-colors"
            />
          </div>
        )}

        {/* Tap-to-Select Candidate Names ONLY */}
        <div
          role="radiogroup"
          aria-label="Daftar Nama Kandidat Presiden KSPM TUP"
          className="space-y-3"
        >
          {candidates.map((candidate) => {
            const isSelected = selectedCandidateId === candidate.id;
            return (
              <button
                key={candidate.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={confirming || submitting}
                onClick={() => {
                  setSelectedCandidateId(candidate.id);
                  setErrorMessage(null);
                }}
                className={`w-full flex items-center justify-between gap-4 px-4 py-4 rounded-xl border-2 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isSelected
                    ? 'border-[#2563EB] bg-[#2563EB]/[0.05]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <span
                  className={`text-base font-semibold ${
                    isSelected ? 'text-[#1E40AF]' : 'text-slate-800'
                  }`}
                >
                  {candidate.name}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        {/* Primary Action / Confirmation */}
        {!confirming ? (
          <div className="mt-6">
            <button
              type="button"
              onClick={handleRequestConfirm}
              disabled={!selectedCandidate}
              className="w-full py-3.5 px-5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
            >
              Kirim Suara
            </button>
          </div>
        ) : (
          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-sm text-slate-700 mb-4 leading-relaxed">
              Konfirmasi pilihan Anda:{' '}
              <strong className="font-semibold text-slate-900">
                {selectedCandidate?.name}
              </strong>
              . Pilihan tidak dapat diubah setelah dikirim.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirming(false)}
                className="py-2.5 px-4 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitVote}
                className="py-2.5 px-4 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                {submitting ? 'Mengirim...' : 'Ya, Kirim'}
              </button>
            </div>
          </div>
        )}

        {/* Clean Card Footer */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            Anonim & Rahasia
          </span>
          <span>1 pemilih · 1 suara</span>
        </div>
      </div>
    </div>
  );
}
