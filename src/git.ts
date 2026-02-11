import { execSync } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { RawCommit } from "./types";


// ── Helper: run a git command and return trimmed stdout ──────

function run(cmd: string, cwd?: string): string {
  try {
    return execSync(cmd, {
      cwd,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"], // capture stderr
      maxBuffer: 10 * 1024 * 1024, // 10 MB — large diffs
    }).trim();
  } catch (err: unknown) {
    const execErr = err as { stderr?: string; message?: string };
    const stderr = execErr.stderr?.trim() ?? execErr.message ?? String(err);
    throw new Error(stderr);
  }
}

// ── Validate that git is installed ───────────────────────────

export function ensureGitInstalled(): void {
  try {
    run("git --version");
  } catch {
    console.error(
      "Error: Git is not installed or not found in PATH. Please install Git and try again."
    );
    process.exit(1);
  }
}

// ── Validate current directory is a git repo ─────────────────

export function ensureInsideGitRepo(): void {
  try {
    const result = run("git rev-parse --is-inside-work-tree");
    if (result !== "true") {
      throw new Error("not a git repo");
    }
  } catch {
    console.error(
      "Error: The current directory is not inside a Git repository.\n" +
        "       Run this command from within a Git repo, or use --url to analyze a remote repository."
    );
    process.exit(1);
  }
}

// ── Clone a remote repo into a temp directory ────────────────

export function cloneRemoteRepo(url: string, depth: number): string {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "commit-critic-"));

  console.log(`Cloning ${url} (depth ${depth})...`);

  try {
    run(`git clone --depth ${depth} "${url}" "${tmpDir}"`);
  } catch (err: unknown) {
    // Clean up on failure
    cleanupTempDir(tmpDir);
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: Failed to clone repository.\n       ${message}`);
    process.exit(1);
  }

  return tmpDir;
}

// ── Clean up temp directory ──────────────────────────────────

export function cleanupTempDir(dir: string): void {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // Best-effort cleanup; swallow errors
  }
}

// ── Fetch commit log ─────────────────────────────────────────
// Returns an array of { hash, message } using unit-separator delimited format.

export function getCommitLog(depth: number, cwd?: string): RawCommit[] {
  let output: string;
  try {
    output = run(`git log -n ${depth} --pretty=format:%H%x1f%s`, cwd);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: Failed to read commit history.\n       ${message}`);
    process.exit(1);
  }

  if (!output || output.length === 0) {
    console.error(
      "Error: No commits found in this repository. The repository may be empty."
    );
    process.exit(1);
  }

  const commits: RawCommit[] = output
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => {
      const separatorIdx = line.indexOf("\x1f");
      if (separatorIdx === -1) {
        return { hash: line, message: line };
      }
      return {
        hash: line.substring(0, separatorIdx),
        message: line.substring(separatorIdx + 1),
      };
    });

  if (commits.length === 0) {
    console.error(
      "Error: No commits found in this repository. The repository may be empty."
    );
    process.exit(1);
  }

  return commits;
}

// ── Get staged diff ──────────────────────────────────────────

export function getStagedDiff(): string {
  try {
    return run("git diff --staged");
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: Failed to read staged changes.\n       ${message}`);
    process.exit(1);
  }
}

// ── Commit with message ──────────────────────────────────────

export function commitWithMessage(message: string): void {
  try {
    // Use stdin to avoid shell escaping issues with complex messages
    execSync("git commit -F -", {
      input: message,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch (err: unknown) {
    const execErr = err as { stderr?: string; message?: string };
    const stderr = execErr.stderr?.trim() ?? execErr.message ?? String(err);
    console.error(`Error: Failed to create commit.\n       ${stderr}`);
    process.exit(1);
  }
}
