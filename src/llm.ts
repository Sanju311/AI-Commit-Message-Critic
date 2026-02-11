import OpenAI from "openai";
import * as dotenv from "dotenv";
import { CommitAnalysis, RawCommit } from "./types";


dotenv.config();

// ── Validate API key ─────────────────────────────────────────

function getClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    console.error(
      "Error: OPENAI_API_KEY is not set.\n" +
        "       Create a .env file with OPENAI_API_KEY=your-key or export it as an environment variable."
    );
    process.exit(1);
  }
  return new OpenAI({ apiKey });
}

// ── Analysis prompt (system) ─────────────────────────────────

const ANALYSIS_SYSTEM_PROMPT = `You are a senior software engineer reviewing Git commit messages.

Your task:
- Evaluate the quality of each commit message
- Judge clarity, specificity, scope, and usefulness
- Do NOT assume access to code or diffs
- Improve wording only, do NOT invent implementation details

For EACH commit, return a JSON object with:
- commit: the original commit message (verbatim)
- score: number from 1 to 10
- vague: boolean (true if unclear what changed or where)
- issues: array of short issues (ONLY if score <= 4)
- better: improved commit message (ONLY if score <= 4)
- whyGood: short explanation (ONLY if score >= 8)

Rules:
- score <= 4 → BAD commit
- score 5–7 → NEUTRAL commit
- score >= 8 → GOOD commit
- Do NOT include fields that do not apply
- Do NOT hallucinate code details
- Be concise and consistent

Return ONLY a valid JSON array. No markdown, no explanation.`;

// ── Interactive write prompt (system) ────────────────────────

const WRITE_SYSTEM_PROMPT = `You are a senior engineer helping write a Git commit message.

Given the staged diff below:
- Infer what changed
- Identify scope and intent
- Use conventional commit style
- Write a clear, concise commit message

Return ONLY a suggested commit message with:
- One-line title
- Optional bullet points

Do NOT include explanations.`;

// ── Call LLM for a batch of commits (analysis) ──────────────

async function analyzeCommitBatch(
  client: OpenAI,
  commits: RawCommit[]
): Promise<CommitAnalysis[]> {
  const commitList = commits
    .map((c, i) => `${i + 1}. ${c.message}`)
    .join("\n");

  const response = await client.chat.completions.create({
    model: "gpt-4o-mini",
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: ANALYSIS_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Input commits:\n${commitList}\n\nReturn a JSON object with key "results" containing an array of analysis objects.`,
      },
    ],
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Empty response from LLM.");
  }

  let parsed: { results: CommitAnalysis[] };
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error(`Failed to parse LLM response as JSON:\n${content}`);
  }

  const results: CommitAnalysis[] = (parsed.results ?? []).map(
    (item: CommitAnalysis, idx: number) => {
      const original = commits[idx];
      return {
        commit: original?.message ?? item.commit,
        score: item.score,
        vague: item.vague,
        oneWord: original
          ? original.message.trim().split(/\s+/).length === 1
          : false,
        // Enforce field rules per spec
        ...(item.score <= 4
          ? { issues: item.issues, better: item.better }
          : {}),
        ...(item.score >= 8 ? { whyGood: item.whyGood } : {}),
      };
    }
  );

  return results;
}

// ── Analyze commits in parallel batches ──────────────────────

export async function analyzeCommits(
  commits: RawCommit[]
): Promise<CommitAnalysis[]> {
  const client = getClient();

  const BATCH_SIZE = 5;
  const MAX_CONCURRENCY = 10;

  // Split into batches of up to 5 commits each
  const batches: RawCommit[][] = [];
  for (let i = 0; i < commits.length; i += BATCH_SIZE) {
    batches.push(commits.slice(i, i + BATCH_SIZE));
  }

  console.log(
    `Sending ${batches.length} batch(es) to LLM (${commits.length} commits total)...\n`
  );

  // Process with concurrency cap
  const allResults: CommitAnalysis[] = [];

  for (let i = 0; i < batches.length; i += MAX_CONCURRENCY) {
    const chunk = batches.slice(i, i + MAX_CONCURRENCY);
    const promises = chunk.map((batch) =>
      analyzeCommitBatch(client, batch)
    );

    try {
      const results = await Promise.all(promises);
      for (const batch of results) {
        allResults.push(...batch);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(
        `Error: LLM analysis failed.\n       ${message}\n\n` +
          "       Make sure your OPENAI_API_KEY is valid and you have API credits."
      );
      process.exit(1);
    }
  }

  return allResults;
}

// ── Suggest a commit message from staged diff ────────────────

export async function suggestCommitMessage(diff: string): Promise<string> {
  const client = getClient();

  let response: OpenAI.Chat.Completions.ChatCompletion;
  try {
    response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: WRITE_SYSTEM_PROMPT },
        { role: "user", content: `Staged diff:\n\n${diff}` },
      ],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      `Error: LLM request failed.\n       ${message}\n\n` +
        "       Make sure your OPENAI_API_KEY is valid and you have API credits."
    );
    process.exit(1);
  }

  const content = response.choices[0]?.message?.content;
  if (!content || content.trim().length === 0) {
    console.error("Error: LLM returned an empty commit suggestion.");
    process.exit(1);
  }

  return content.trim();
}
