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
  isAdmin: boolean;
  onVoteRecorded: () => void;
  onOpenAdmin?: () => void;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function VoterBallot({
  voterId,
  config,
  candidates,
  hasVoted,
  loadingState,
  isAdmin,
  onVoteRecorded,
  onOpenAdmin,
}: VoterBallotProps) {
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedCandidate = candidates.find((c) => c.id === selectedCandidateId) ?? null;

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
      <div className="max-w-2xl mx-auto">
        <div className="bg-white border border-stone-200 rounded-xl p-8 space-y-4 animate-pulse">
          <div className="h-5 w-40 bg-stone-200 rounded" />
          <div className="h-8 w-3/4 bg-stone-200 rounded" />
          <div className="pt-4 space-y-3">
            <div className="h-16 w-full bg-stone-100 rounded-lg" />
            <div className="h-16 w-full bg-stone-100 rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (hasVoted) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="bg-white border border-stone-200 rounded-xl p-8 md:p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mb-5">
            <Check className="w-6 h-6" strokeWidth={2.25} />
          </div>
          <p className="text-xs font-medium tracking-widest uppercase text-stone-500 mb-2">
            Pemilihan Presiden KSPM TUP 2026/2027
          </p>
          <h2 className="font-serif text-2xl md:text-3xl font-semibold text-stone-900 mb-3">
            Suara Anda Telah Tercatat
          </h2>
          <p className="text-sm md:text-base text-stone-600 leading-relaxed max-w-md mx-auto">
            Terima kasih telah berpartisipasi secara anonim. Setiap pemilih hanya memiliki satu hak suara, dan hasil perolehan suara bersifat rahasia serta hanya dapat dilihat oleh admin.
          </p>
          <div className="mt-8 pt-6 border-t border-stone-200 flex items-center justify-center gap-2 text-xs text-stone-500">
            <ShieldCheck className="w-4 h-4 text-stone-400" />
            <span>Anonim · Satu pemilih satu suara</span>
            <span aria-hidden="true">·</span>
            <span>Hasil khusus admin</span>
          </div>
        </div>
      </div>
    );
  }

  if (!config || !config.isOpen) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="bg-white border border-stone-200 rounded-xl p-8 md:p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-stone-100 border border-stone-200 text-stone-600 flex items-center justify-center mb-5">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-serif text-2xl font-semibold text-stone-900 mb-2">
            Pemungutan Suara Sedang Ditutup
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed max-w-md mx-auto">
            Bilik suara Pemilihan Presiden KSPM TUP Periode 2026/2027 belum dibuka atau telah ditutup oleh panitia pemilihan.
          </p>
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="mt-6 inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162D4C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kelola di Panel Admin
            </button>
          )}
        </div>
      </div>
    );
  }

  if (candidates.length === 0) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="bg-white border border-stone-200 rounded-xl p-8 md:p-10 text-center">
          <h2 className="font-serif text-2xl font-semibold text-stone-900 mb-2">
            Daftar Kandidat Belum Tersedia
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed max-w-md mx-auto">
            Panitia pemilihan KSPM TUP belum menambahkan daftar nama kandidat Presiden untuk periode 2026/2027.
          </p>
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="mt-6 inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162D4C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tambah Kandidat di Panel Admin
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8 text-center">
        <p className="text-xs font-medium tracking-widest uppercase text-stone-500 mb-2">
          Surat Suara Anonim · Periode 2026/2027
        </p>
        <h1 className="font-serif text-3xl md:text-4xl font-semibold text-stone-900 tracking-tight">
          Pemilihan Presiden KSPM TUP
        </h1>
        <p className="mt-3 text-sm text-stone-600 max-w-lg mx-auto leading-relaxed">
          Pilih satu nama kandidat di bawah ini. Pemungutan suara bersifat anonim tanpa login dan hanya dapat dikirim satu kali.
        </p>
      </div>

      <div className="bg-white border border-stone-200 rounded-xl p-6 md:p-8">
        {config.requireToken && (
          <div className="mb-6 pb-6 border-b border-stone-200">
            <label
              htmlFor="voter-token"
              className="block text-sm font-medium text-stone-800 mb-1.5"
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
              className="w-full px-4 py-2.5 text-sm font-mono uppercase tracking-wider text-stone-900 bg-stone-50 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] transition-colors"
            />
            <p className="mt-1.5 text-xs text-stone-500">
              Masukkan kode token unik sekali pakai yang diberikan oleh panitia.
            </p>
          </div>
        )}

        <div role="radiogroup" aria-label="Daftar Nama Kandidat Presiden KSPM TUP" className="space-y-3">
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
                className={`w-full flex items-center justify-between gap-4 px-5 py-4 rounded-lg border text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                  isSelected
                    ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.04]'
                    : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/70'
                }`}
              >
                <span className="text-base md:text-lg font-medium text-stone-900">
                  {candidate.name}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'border-[#1E3A5F] bg-[#1E3A5F]'
                      : 'border-stone-300 bg-white'
                  }`}
                >
                  {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                </span>
              </button>
            );
          })}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            {errorMessage}
          </div>
        )}

        {!confirming ? (
          <div className="mt-7 pt-6 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p className="text-xs text-stone-500">
              1 pemilih hanya dapat memilih 1 kandidat.
            </p>
            <button
              type="button"
              onClick={handleRequestConfirm}
              disabled={!selectedCandidate}
              className="px-6 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162D4C] disabled:bg-stone-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kirim Pilihan
            </button>
          </div>
        ) : (
          <div className="mt-7 pt-6 border-t border-stone-200">
            <p className="text-sm text-stone-700 mb-4 leading-relaxed">
              Konfirmasi pilihan Anda:{' '}
              <strong className="font-semibold text-stone-900">
                {selectedCandidate?.name}
              </strong>
              . Setelah dikirim, suara tidak dapat diubah atau diulang.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirming(false)}
                className="px-4 py-2 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitVote}
                className="px-5 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162D4C] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {submitting ? 'Menyimpan Suara...' : 'Konfirmasi & Kirim Suara'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
