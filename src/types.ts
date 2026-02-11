// ── Data Models ──────────────────────────────────────────────

export type CommitAnalysis = {
  commit: string;
  score: number; // 1–10
  vague: boolean;
  oneWord: boolean;
  issues?: string[]; // ONLY for bad commits (score <= 4)
  better?: string; // ONLY for bad commits (score <= 4)
  whyGood?: string; // ONLY for good commits (score >= 8)
};

// ── CLI Arguments ────────────────────────────────────────────

export type CliArgs = {
  mode: "analyze" | "write";
  url?: string;
  depth: number;
};

// ── Raw commit from git log ──────────────────────────────────

export type RawCommit = {
  hash: string;
  message: string;
};

// ── Stats computed after analysis ────────────────────────────

export type CommitStats = {
  total: number;
  averageScore: number;
  vagueCount: number;
  vaguePercent: number;
  oneWordCount: number;
  oneWordPercent: number;
};
