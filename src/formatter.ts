import { CommitAnalysis, CommitStats } from "./types";

// ── ANSI color codes ─────────────────────────────────────────

const RESET = "\x1b[0m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const ORANGE = "\x1b[38;5;208m"; // 256-color orange

// ── Section divider ──────────────────────────────────────────

const DIVIDER = "━━━━━━━━━━━━━━━━━━━━━━━━━━━━";

// ── Colorize a score based on value ──────────────────────────
// score <= 2  → orange
// score 3–5   → yellow
// score > 7   → green

function colorScore(score: number): string {
  const text = `${score}/10`;
  if (score <= 2) return `${ORANGE}${text}${RESET}`;
  if (score <= 5) return `${YELLOW}${text}${RESET}`;
  return `${GREEN}${text}${RESET}`;
}

// ── Compute stats from ALL analyzed commits ──────────────────

export function computeStats(analyses: CommitAnalysis[]): CommitStats {
  const total = analyses.length;

  if (total === 0) {
    return {
      total: 0,
      averageScore: 0,
      vagueCount: 0,
      vaguePercent: 0,
      oneWordCount: 0,
      oneWordPercent: 0,
    };
  }

  const sumScore = analyses.reduce((sum, a) => sum + a.score, 0);
  const vagueCount = analyses.filter((a) => a.vague).length;
  const oneWordCount = analyses.filter((a) => a.oneWord).length;

  return {
    total,
    averageScore: Math.round((sumScore / total) * 10) / 10,
    vagueCount,
    vaguePercent: Math.round((vagueCount / total) * 100),
    oneWordCount,
    oneWordPercent: Math.round((oneWordCount / total) * 100),
  };
}

// ── Format the full analysis output ──────────────────────────

export function formatAnalysisOutput(analyses: CommitAnalysis[]): string {
  const bad = analyses.filter((a) => a.score <= 4);
  const good = analyses.filter((a) => a.score >= 8);
  const stats = computeStats(analyses);

  const lines: string[] = [];

  // ── Bad commits ────────────────────────────────────────────
  if (bad.length > 0) {
    lines.push("");
    lines.push(DIVIDER);
    lines.push("💩 COMMITS THAT NEED WORK");
    lines.push(DIVIDER);

    for (const commit of bad) {
      lines.push("");
      lines.push(`Commit: "${commit.commit}"`);
      lines.push(`Score: ${colorScore(commit.score)}`);

      if (commit.issues && commit.issues.length > 0) {
        lines.push(`Issue: ${commit.issues.join("; ")}`);
      }

      if (commit.better) {
        lines.push(`Better: "${GREEN}${commit.better}${RESET}"`);
      }
    }
  }

  // ── Good commits ───────────────────────────────────────────
  if (good.length > 0) {
    lines.push("");
    lines.push(DIVIDER);
    lines.push("💎 WELL-WRITTEN COMMITS");
    lines.push(DIVIDER);

    for (const commit of good) {
      lines.push("");
      lines.push(`Commit: "${commit.commit}"`);
      lines.push(`Score: ${colorScore(commit.score)}`);

      if (commit.whyGood) {
        lines.push(`Why it's good: ${commit.whyGood}`);
      }
    }
  }

  // ── Stats ──────────────────────────────────────────────────
  lines.push("");
  lines.push(DIVIDER);
  lines.push("📊 YOUR STATS");
  lines.push(DIVIDER);
  lines.push(`Average score: ${colorScore(stats.averageScore)}`);
  lines.push(
    `Vague commits: ${stats.vagueCount} (${stats.vaguePercent}%)`
  );
  lines.push(
    `One-word commits: ${stats.oneWordCount} (${stats.oneWordPercent}%)`
  );
  lines.push("");

  return lines.join("\n");
}

// ── Format the suggested commit message box ──────────────────

export function formatSuggestedCommit(message: string): string {
  const lines: string[] = [];
  lines.push("");
  lines.push("Suggested commit message:");
  lines.push(DIVIDER);
  lines.push(`${GREEN}${message}${RESET}`);
  lines.push(DIVIDER);
  lines.push("");
  return lines.join("\n");
}
