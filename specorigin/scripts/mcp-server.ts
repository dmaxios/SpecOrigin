#!/usr/bin/env node
/**
 * SpecOrigin MCP adapter (ADR-002 scope / ADR-010 M5 / WP6).
 *
 * Minimal stdio JSON-RPC server exposing the framework over the Model
 * Context Protocol with an honest capability mapping (ADR-009 axes):
 *
 *   - exec: llm skills with standalone: true, plus all planning skills →
 *     MCP **prompts** (the client's model executes them; planning results
 *     are advisory outside the envelope, per ADR-011 D7).
 *   - Deterministic framework scripts → MCP **tools** (this process
 *     executes them): resolve_roots, validate_run_layout, target_gate.
 *
 * No SDK dependency — the protocol subset (initialize, prompts/list,
 * prompts/get, tools/list, tools/call) is small enough to speak directly.
 *
 * Usage: npx tsx specorigin/scripts/mcp-server.ts   (stdio transport)
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { globSync } from "glob";
import yaml from "js-yaml";

const FRAMEWORK_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const SPECORIGIN = join(FRAMEWORK_ROOT, "specorigin");

interface Prompt { name: string; description: string; body: string }

function loadPrompts(): Prompt[] {
  const prompts: Prompt[] = [];
  for (const rel of globSync("skills/*/*/SKILL.md", { cwd: SPECORIGIN }).sort()) {
    const text = readFileSync(join(SPECORIGIN, rel), "utf-8");
    const m = /^---\s*\n([\s\S]*?)\n---/.exec(text);
    if (!m) continue;
    const fm = (yaml.load(m[1]) ?? {}) as Record<string, unknown>;
    const isPlan = String(fm.name ?? "").endsWith("/plan");
    if (fm.standalone !== true && !isPlan) continue;
    const body = text
      .slice(m[0].length)
      .replace(/<!-- include: ([a-z0-9_-]+\.md) -->/g, (_x, r: string) =>
        readFileSync(join(SPECORIGIN, "templates", r), "utf-8").trimEnd(),
      );
    prompts.push({
      name: `spor-${String(fm.name).replace(/\//g, "-")}`,
      description: `${fm.description}${isPlan ? " (advisory plan — no PLAN & APPROVE outside the envelope)" : ""}`,
      body,
    });
  }
  return prompts;
}

const TOOLS = [
  {
    name: "spor_resolve_roots",
    description: "Resolve SpecOrigin framework/workspace/data roots for a directory (anchored or embedded).",
    inputSchema: { type: "object", properties: { start_dir: { type: "string" } }, required: ["start_dir"] },
    run: (a: Record<string, string>) =>
      execFileSync("npx", ["tsx", join(SPECORIGIN, "scripts", "resolve-roots.ts"), a.start_dir], { stdio: "pipe" }).toString(),
  },
  {
    name: "spor_validate_run_layout",
    description: "Validate a run directory's folder layout against the declared skill tree.",
    inputSchema: { type: "object", properties: { run_dir: { type: "string" } }, required: ["run_dir"] },
    run: (a: Record<string, string>) =>
      execFileSync("npx", ["tsx", join(SPECORIGIN, "scripts", "validate-run-layout.ts"), a.run_dir], { stdio: "pipe" }).toString(),
  },
  {
    name: "spor_target_gate",
    description: "Run the deterministic SpecOrigin target gate (anchor, run layout, promotion integrity, framework pin) against a target repo.",
    inputSchema: { type: "object", properties: { target_dir: { type: "string" } }, required: ["target_dir"] },
    run: (a: Record<string, string>) => {
      try {
        // `2>&1` dropped with the shell; the catch below already reads stdout, and
        // stderr is available on the error object when it is needed.
        execFileSync("npx", ["tsx", join(SPECORIGIN, "scripts", "target-gate.ts"), a.target_dir], { stdio: "pipe" });
        return "PASS";
      } catch (e) {
        return `FAIL\n${String((e as { stdout?: Buffer }).stdout ?? "")}`;
      }
    },
  },
];

const prompts = loadPrompts();

function respond(id: unknown, result: unknown): void {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
}
function respondError(id: unknown, code: number, message: string): void {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }) + "\n");
}

let buffer = "";
process.stdin.on("data", chunk => {
  buffer += chunk.toString();
  let idx: number;
  while ((idx = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (!line) continue;
    let msg: { id?: unknown; method?: string; params?: Record<string, unknown> };
    try {
      msg = JSON.parse(line);
    } catch {
      continue;
    }
    const { id, method, params } = msg;
    if (method === "initialize") {
      respond(id, {
        protocolVersion: "2024-11-05",
        capabilities: { prompts: {}, tools: {} },
        serverInfo: { name: "specorigin", version: "1" },
      });
    } else if (method === "notifications/initialized") {
      /* no response to notifications */
    } else if (method === "prompts/list") {
      respond(id, { prompts: prompts.map(p => ({ name: p.name, description: p.description })) });
    } else if (method === "prompts/get") {
      const p = prompts.find(x => x.name === (params?.name as string));
      if (!p) respondError(id, -32602, `unknown prompt: ${params?.name}`);
      else respond(id, { description: p.description, messages: [{ role: "user", content: { type: "text", text: p.body } }] });
    } else if (method === "tools/list") {
      respond(id, { tools: TOOLS.map(t => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })) });
    } else if (method === "tools/call") {
      const t = TOOLS.find(x => x.name === (params?.name as string));
      if (!t) respondError(id, -32602, `unknown tool: ${params?.name}`);
      else {
        try {
          const out = t.run((params?.arguments ?? {}) as Record<string, string>);
          respond(id, { content: [{ type: "text", text: out }] });
        } catch (e) {
          respond(id, { content: [{ type: "text", text: `ERROR: ${(e as Error).message}` }], isError: true });
        }
      }
    } else if (id !== undefined) {
      respondError(id, -32601, `method not supported: ${method}`);
    }
  }
});
process.stdin.on("end", () => process.exit(0));
