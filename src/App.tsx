import { useCallback, useEffect, useState } from 'react';
import { fetchPublicElection } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginModal } from './components/AdminLoginModal';
import { VoterBallot } from './components/VoterBallot';
import type { Candidate, ElectionConfig } from './types';

type AppView = 'ballot' | 'admin';

const VOTER_ID_STORAGE_KEY = 'kspm_tup_voter_id_2026_2027';
const VOTED_FLAG_STORAGE_KEY = 'kspm_tup_voted_2026_2027';

function getOrCreateAnonymousVoterId(): string {
  const existing = window.localStorage.getItem(VOTER_ID_STORAGE_KEY);
  if (existing && /^v_[a-f0-9]{32}$/.test(existing)) {
    return existing;
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const nextId = `v_${hex}`;
  window.localStorage.setItem(VOTER_ID_STORAGE_KEY, nextId);
  return nextId;
}

export default function App() {
  const [voterId] = useState<string>(() => getOrCreateAnonymousVoterId());
  // Admin Bearer session stored strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [view, setView] = useState<AppView>('ballot');

  const [config, setConfig] = useState<ElectionConfig | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [hasVoted, setHasVoted] = useState<boolean>(() => {
    return window.localStorage.getItem(VOTED_FLAG_STORAGE_KEY) === 'true';
  });
  const [loadingData, setLoadingData] = useState(true);

  const isAdmin = Boolean(adminToken);

  const refreshPublicElection = useCallback(async () => {
    try {
      const data = await fetchPublicElection(voterId);
      setConfig(data.config);
      setCandidates(data.candidates);
      setHasVoted(data.hasVoted);
      if (data.hasVoted) {
        window.localStorage.setItem(VOTED_FLAG_STORAGE_KEY, 'true');
      } else {
        window.localStorage.removeItem(VOTED_FLAG_STORAGE_KEY);
      }
    } catch (error) {
      console.error('Failed to load election state:', error);
    } finally {
      setLoadingData(false);
    }
  }, [voterId]);

  useEffect(() => {
    void refreshPublicElection();
  }, [refreshPublicElection]);

  const handleAdminLoginSuccess = (token: string, username: string) => {
    setAdminToken(token);
    setAdminUsername(username);
    setLoginModalOpen(false);
    setView('admin');
  };

  const handleAdminSignOut = () => {
    setAdminToken(null);
    setAdminUsername(null);
    setView('ballot');
  };

  const handleVoteRecorded = () => {
    window.localStorage.setItem(VOTED_FLAG_STORAGE_KEY, 'true');
    setHasVoted(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#1C1917]">
      {/* Strict 3-Zone Top Bar */}
      <header className="border-b border-stone-200 bg-white/90 backdrop-blur-xs sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setView('ballot');
            }}
            className="font-serif text-lg font-semibold tracking-tight text-stone-900 whitespace-nowrap shrink-0"
          >
            KSPM TUP
          </a>

          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setView('ballot')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                view === 'ballot'
                  ? 'text-stone-900 border-[#1E3A5F]'
                  : 'text-stone-500 border-transparent hover:text-stone-900'
              }`}
            >
              Bilik Suara
            </button>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => setView('admin')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  view === 'admin'
                    ? 'text-stone-900 border-[#1E3A5F]'
                    : 'text-stone-500 border-transparent hover:text-stone-900'
                }`}
              >
                Hasil & Admin
              </button>
            ) : (
              <a
                href="#ketentuan"
                onClick={() => setView('ballot')}
                className="py-1 text-stone-500 hover:text-stone-900 transition-colors whitespace-nowrap shrink-0 border-b-2 border-transparent"
              >
                Ketentuan
              </a>
            )}
          </nav>

          <div className="flex items-center shrink-0">
            {isAdmin ? (
              <button
                type="button"
                onClick={handleAdminSignOut}
                className="px-4 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Keluar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="px-4 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk Admin
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-14">
        {view === 'admin' && adminToken ? (
          <AdminDashboard
            adminToken={adminToken}
            onSessionExpired={handleAdminSignOut}
            onPublicDataChanged={() => void refreshPublicElection()}
          />
        ) : (
          <div className="space-y-12">
            <VoterBallot
              voterId={voterId}
              config={config}
              candidates={candidates}
              hasVoted={hasVoted}
              loadingState={loadingData}
              isAdmin={isAdmin}
              onVoteRecorded={handleVoteRecorded}
              onOpenAdmin={() => setView('admin')}
            />

            <section
              id="ketentuan"
              className="max-w-3xl mx-auto pt-8 border-t border-stone-200 grid grid-cols-1 md:grid-cols-3 gap-8"
            >
              <div>
                <p className="text-xs font-mono text-stone-400 mb-1.5">01.</p>
                <h2 className="font-serif text-base font-semibold text-stone-900 mb-1">
                  Anonim Tanpa Login
                </h2>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Pemilih dapat langsung memilih tanpa perlu masuk akun. Identitas pemilih tidak dicatat.
                </p>
              </div>
              <div>
                <p className="text-xs font-mono text-stone-400 mb-1.5">02.</p>
                <h2 className="font-serif text-base font-semibold text-stone-900 mb-1">
                  Hanya Nama Kandidat
                </h2>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Surat suara hanya menampilkan nama kandidat Presiden KSPM TUP dan hanya 1 kandidat per pemilih.
                </p>
              </div>
              <div>
                <p className="text-xs font-mono text-stone-400 mb-1.5">03.</p>
                <h2 className="font-serif text-base font-semibold text-stone-900 mb-1">
                  Hasil Khusus Admin
                </h2>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Perolehan suara dijaga kerahasiaannya dan hanya dapat diakses oleh panitia/admin.
                </p>
              </div>
            </section>
          </div>
        )}
      </main>

      <AdminLoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onSuccess={handleAdminLoginSuccess}
      />

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-stone-200 bg-white/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
          <span>Pemilihan Presiden KSPM TUP · Periode 2026/2027</span>
          <span>
            {isAdmin && adminUsername
              ? `Admin: ${adminUsername}`
              : 'Pemungutan suara bersifat anonim'}
          </span>
        </div>
      </footer>
    </div>
  );
}
