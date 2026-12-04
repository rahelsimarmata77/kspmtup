export interface ElectionConfig {
  title: string;
  isOpen: boolean;
  minVoterTarget: number;
  requireToken: boolean;
  updatedAt?: string;
}

export interface Candidate {
  id: string;
  name: string;
  order: number;
  isActive: boolean;
}

export interface VoterToken {
  id: string;
  code: string;
  used: boolean;
  usedById: string;
}

export interface CandidateTally {
  candidate: Candidate;
  votes: number;
  percentage: number;
}

export interface AdminResultsResponse {
  totalVotes: number;
  config: ElectionConfig;
  candidates: Candidate[];
  tallies: CandidateTally[];
}
