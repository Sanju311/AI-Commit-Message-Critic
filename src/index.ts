import * as readline from "readline";
import { parseArgs } from "./cli";
import {
  ensureGitInstalled,
  ensureInsideGitRepo,
  cloneRemoteRepo,
  cleanupTempDir,
  getCommitLog,
  getStagedDiff,
  commitWithMessage,
} from "./git";
import { analyzeCommits, suggestCommitMessage } from "./llm";
import { formatAnalysisOutput, formatSuggestedCommit } from "./formatter";


// ── Prompt helper for interactive mode ───────────────────────

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

// ── Analysis mode ────────────────────────────────────────────

async function runAnalyze(
  url: string | undefined,
  depth: number
): Promise<void> {
  let cwd: string | undefined;
  let tempDir: string | undefined;

  if (url) {
    // Remote repo: clone to temp dir
    tempDir = cloneRemoteRepo(url, depth);
    cwd = tempDir;
  } else {
    // Local repo: validate we're inside a git repo
    ensureInsideGitRepo();
  }

  try {
    console.log(`\nAnalyzing last ${depth} commits...\n`);

    const commits = getCommitLog(depth, cwd);
    console.log(`Found ${commits.length} commit(s).\n`);

    const analyses = await analyzeCommits(commits);
    const output = formatAnalysisOutput(analyses);

    console.log(output);
  } finally {
    // Always clean up temp directory
    if (tempDir) {
      cleanupTempDir(tempDir);
    }
  }
}

// ── Interactive write mode ───────────────────────────────────

async function runWrite(): Promise<void> {
  ensureInsideGitRepo();

  console.log("\nAnalyzing staged changes...\n");

  const diff = getStagedDiff();

  if (!diff || diff.trim().length === 0) {
    console.error(
      "Error: No staged changes found.\n" +
        '       Stage your changes with "git add" before running --write.'
    );
    process.exit(1);
  }

  // Count file stats from diff
  const filesChanged = (diff.match(/^diff --git/gm) || []).length;
  const additions = (diff.match(/^\+[^+]/gm) || []).length;
  const deletions = (diff.match(/^-[^-]/gm) || []).length;

  console.log(
    `Changes detected: ${filesChanged} file(s) changed, +${additions} -${deletions} lines\n`
  );

  console.log("Generating commit message suggestion...\n");

  const suggested = await suggestCommitMessage(diff);
  console.log(formatSuggestedCommit(suggested));

  const answer = await prompt(
    'Press Enter to accept, type your own message, or "q" to cancel:\n> '
  );

  const trimmed = answer.trim();

  if (trimmed.toLowerCase() === "q" || trimmed.toLowerCase() === "cancel") {
    console.log("\n❌ Commit cancelled.");
    return;
  }

  const finalMessage = trimmed.length > 0 ? trimmed : suggested;

  commitWithMessage(finalMessage);
  console.log("\n✅ Commit created successfully!");
}

// ── Main ─────────────────────────────────────────────────────

async function main(): Promise<void> {
  ensureGitInstalled();

  const args = parseArgs(process.argv);

  if (args.mode === "analyze") {
    await runAnalyze(args.url, args.depth);
  } else {
    await runWrite();
  }
}

main().catch((err) => {
  console.error(`\nUnexpected error: ${err.message ?? err}`);
  process.exit(1);
});
