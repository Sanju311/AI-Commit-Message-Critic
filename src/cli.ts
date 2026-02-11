import { CliArgs } from "./types";

// ── Known flags ──────────────────────────────────────────────

const KNOWN_FLAGS = ["--analyze", "--write", "--url", "--depth"];

// ── CLI Argument Parser ──────────────────────────────────────
// Parses process.argv into a typed CliArgs object.
// Exits with a helpful message on invalid input.

export function parseArgs(argv: string[]): CliArgs {
  const args = argv.slice(2); // strip node + script path

  // ── Reject unrecognized flags ──────────────────────────────
  for (const arg of args) {
    if (arg.startsWith("--")) {
      const flagName = arg.split("=")[0]; // strip =value if present
      if (!KNOWN_FLAGS.includes(flagName)) {
        exitWithError(
          `Unknown flag "${flagName}". Did you mean one of: ${KNOWN_FLAGS.join(", ")}?`
        );
      }
    }
  }

  const hasAnalyze = args.includes("--analyze");
  const hasWrite = args.includes("--write");

  // ── Validate mode ──────────────────────────────────────────
  if (hasAnalyze && hasWrite) {
    exitWithError("Cannot use --analyze and --write together.");
  }

  if (!hasAnalyze && !hasWrite) {
    printUsage();
    process.exit(1);
  }

  const mode: "analyze" | "write" = hasAnalyze ? "analyze" : "write";

  // ── Parse --url ────────────────────────────────────────────
  let url: string | undefined;
  const urlArg = args.find((a) => a.startsWith("--url=") || a === "--url");

  if (urlArg) {
    if (mode === "write") {
      exitWithError("--url is only valid with --analyze mode.");
    }

    if (urlArg.startsWith("--url=")) {
      url = urlArg.split("=").slice(1).join("="); // handle '=' in value
    } else {
      // --url <value>
      const idx = args.indexOf("--url");
      const nextVal = args[idx + 1];
      if (!nextVal || nextVal.startsWith("--")) {
        exitWithError("--url requires a repository URL value.");
      }
      url = nextVal;
    }

    if (!url || url.trim().length === 0) {
      exitWithError("--url requires a non-empty repository URL.");
    }
  }

  // ── Parse --depth ──────────────────────────────────────────
  let depth = 50;
  const depthArg = args.find(
    (a) => a.startsWith("--depth=") || a === "--depth"
  );

  if (depthArg) {
    let depthStr: string | undefined;

    if (depthArg.startsWith("--depth=")) {
      depthStr = depthArg.split("=")[1];
    } else {
      const idx = args.indexOf("--depth");
      const nextVal = args[idx + 1];
      if (!nextVal || nextVal.startsWith("--")) {
        exitWithError("--depth requires a numeric value.");
      }
      depthStr = nextVal;
    }

    const parsed = parseInt(depthStr, 10);
    if (isNaN(parsed) || parsed < 1) {
      exitWithError("--depth must be a positive integer.");
    }
    if (parsed > 50) {
      exitWithError(
        "--depth cannot exceed 50. Please use a value between 1 and 50."
      );
    }
    depth = parsed;
  }

  return { mode, url, depth };
}

// ── Error helper — prints message + usage, then exits ────────

function exitWithError(message: string): never {
  console.error(`Error: ${message}`);
  printUsage();
  process.exit(1);
}

function printUsage(): void {
  console.log(`
AI Commit Message Critic — Usage:

  node dist/index.js --analyze                Analyze last 50 commits (current repo)
  node dist/index.js --analyze --url=<URL>    Analyze last 50 commits of a remote repo
  node dist/index.js --analyze --depth=<N>    Analyze last N commits up to 50
  node dist/index.js --write                  Interactive commit writer (staged changes)
`);
}
