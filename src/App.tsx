import { useCallback, useEffect, useState } from 'react';
import { fetchPublicElection } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginPage } from './components/AdminLoginPage';
import { VoterBallot } from './components/VoterBallot';
import type { Candidate, ElectionConfig } from './types';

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

function checkIsAdminRoute(): boolean {
  return (
    window.location.pathname.startsWith('/admin') ||
    window.location.hash === '#admin'
  );
}

export default function App() {
  const [voterId] = useState<string>(() => getOrCreateAnonymousVoterId());
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() =>
    checkIsAdminRoute()
  );

  // Admin Bearer session stored strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);

  const [config, setConfig] = useState<ElectionConfig | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [hasVoted, setHasVoted] = useState<boolean>(() => {
    return window.localStorage.getItem(VOTED_FLAG_STORAGE_KEY) === 'true';
  });
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(checkIsAdminRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const navigateToBallot = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
  };

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setIsAdminRoute(true);
  };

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
  };

  const handleAdminSignOut = () => {
    setAdminToken(null);
    setAdminUsername(null);
  };

  const handleVoteRecorded = () => {
    window.localStorage.setItem(VOTED_FLAG_STORAGE_KEY, 'true');
    setHasVoted(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar: Clean Voter View (NO Admin controls) vs Admin Route */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-xs sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateToBallot();
            }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            KSPM TUP
          </a>

          {isAdminRoute ? (
            <>
              <nav className="flex items-center gap-6 text-sm font-medium">
                <button
                  type="button"
                  onClick={navigateToBallot}
                  className="py-1 text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Bilik Suara
                </button>
                <button
                  type="button"
                  onClick={navigateToAdmin}
                  className="py-1 text-slate-900 border-b-2 border-[#2563EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Panel Admin
                </button>
              </nav>

              <div className="flex items-center shrink-0">
                {adminToken ? (
                  <button
                    type="button"
                    onClick={handleAdminSignOut}
                    className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Keluar
                  </button>
                ) : (
                  <span className="text-xs font-medium text-slate-400 whitespace-nowrap shrink-0">
                    Admin Portal
                  </span>
                )}
              </div>
            </>
          ) : (
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
              Pemilihan Presiden 2026/2027
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col justify-center">
        {isAdminRoute ? (
          adminToken ? (
            <AdminDashboard
              adminToken={adminToken}
              onSessionExpired={handleAdminSignOut}
              onPublicDataChanged={() => void refreshPublicElection()}
            />
          ) : (
            <AdminLoginPage
              onSuccess={handleAdminLoginSuccess}
              onBackToBallot={navigateToBallot}
            />
          )
        ) : (
          <VoterBallot
            voterId={voterId}
            config={config}
            candidates={candidates}
            hasVoted={hasVoted}
            loadingState={loadingData}
            onVoteRecorded={handleVoteRecorded}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 bg-white/60">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between text-xs text-slate-400">
          <span>KSPM TUP · Pemilihan Presiden 2026/2027</span>
          {isAdminRoute && adminUsername && (
            <span>Admin: {adminUsername}</span>
          )}
        </div>
      </footer>
    </div>
  );
}
