# AI Commit Message Critic

A TypeScript terminal CLI tool that analyzes Git commit message quality using an LLM and helps developers write better commits.

## Features

- **Analysis mode** — Critique the last N commits (default 50) of any local or remote Git repository
- **Interactive write mode** — Generate a well-formatted commit message from your staged changes
- Parallel LLM batching for fast analysis
- Rich terminal output with score buckets, stats, and actionable suggestions

## Prerequisites

- **Node.js** ≥ 18 — [Install Node.js](https://nodejs.org/)
- **Git** — [Install Git](https://git-scm.com/downloads)
- An **OpenAI API key** — [Get an API key](https://platform.openai.com/api-keys)

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Create a .env file with your OpenAI API key
cp .env.example .env
# Then edit .env and replace "your-api-key-here" with your actual key

# 3. Build
npm run build
```

## Usage

### Analyze commits (current repo)

```bash
node dist/index.js --analyze
```

### Analyze commits (remote repo)

```bash
node dist/index.js --analyze --url="https://github.com/org/repo"
```

Remote repositories are shallow-cloned into a temporary OS directory and automatically cleaned up after analysis.

### Analyze a custom number of commits up to 50

```bash
node dist/index.js --analyze --depth=25
```

### Interactive commit writer

```bash
node dist/index.js --write
```

Stage your changes with `git add` first, then run the command. The tool will:
1. Read `git diff --staged`
2. Send the diff to the LLM for analysis
3. Display a suggested commit message
4. Let you accept it (Enter) or type your own
5. Run `git commit` with the final message

## CLI Flags

| Flag | Description |
| ----------- | ---------------------------------------------------------- |
| `--analyze` | Analyze commit history |
| `--write` | Interactive commit writer |
| `--url` | Optional remote repo URL (must be used with analyze) |
| `--depth` | Number of commits to analyze with default as 50 (must be used with analyze) |

## Environment Variables

| Variable | Required | Description |
| ---------------- | -------- | --------------------- |
| `OPENAI_API_KEY` | Yes | Your OpenAI API key |

## Project Structure

```
src/
├── index.ts       # Entry point — CLI orchestration
├── cli.ts         # Argument parsing
├── git.ts         # Git CLI operations (log, diff, clone, commit)
├── llm.ts         # OpenAI integration (analysis + write prompts)
├── formatter.ts   # Terminal output formatting & stats
└── types.ts       # TypeScript type definitions
```
