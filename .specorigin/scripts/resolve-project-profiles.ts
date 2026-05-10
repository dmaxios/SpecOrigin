#!/usr/bin/env node
/**
 * Resolve project profile pinning to merged effective profiles.
 *
 * Authoritative reference: ADR-004 (Profiles for Industry + Technology Customization).
 *
 * Reads .specorigin/configs/project.yaml, validates against ProjectConfig schema, applies
 * the includes-merge (industry + tech-umbrella case) or project-description-driven resolver
 * (tech project_description case), and writes a single merged "effective" profile per
 * axis to `<run-context-dir>/`. The meta-orchestrator runs this script at run start
 * and threads the resulting paths into every scope-planner consultation.
 *
 * Outputs:
 *   <context-dir>/industry-profile-effective.json   (when an industry profile is pinned)
 *   <context-dir>/tech-profile-effective.json       (when a tech profile or project block is pinned)
 *   <context-dir>/resolution-summary.json           (always — paths + clarifications)
 *
 * Stdout: a JSON envelope with the paths above + a clarifications_needed[] array
 * (for the meta-orchestrator to surface to the user via PLAN & APPROVE).
 *
 * Usage:
 *   npx tsx .specorigin/scripts/resolve-project-profiles.ts <run-context-dir>
 *   # e.g. npx tsx .specorigin/scripts/resolve-project-profiles.ts spor/runs/20260510-150000-some-run/_context
 *
 * Exit codes:
 *   0 — success (effective profiles written; clarifications may still be present)
 *   1 — fatal error (config invalid, missing profile, cycle, etc.)
 *   2 — usage error
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import {
  loadProfile,
  composeProjectTechProfile,
  ProjectDescription,
  MergedProfile,
} from "./load-profile.js";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "..", "..", "..");
const CONFIG_PATH = join(REPO_ROOT, ".specorigin", "configs", "project.yaml");

interface RawConfig {
  version?: string;
  profiles?: { industry?: string; tech?: string; delivery?: string };
  project_description?: ProjectDescription;
  fixture?: string;
  delivery_style?: "classical" | "agile" | "hybrid";
  // Other fields (project identity, data_root, data_subdirs, conventions) are
  // present in project.yaml but not consumed by the resolver — ignored here.
}

interface Clarification {
  source: string;
  question: string;
  proposal?: string;
}

interface ResolutionSummary {
  config_path: string;
  industry_profile_pinned: string | null;
  industry_profile_effective_path: string | null;
  tech_pinning_mode: "umbrella" | "project-description" | "none";
  tech_profile_pinned_or_aspects: string | ProjectDescription | null;
  tech_profile_effective_path: string | null;
  fixture: string | null;
  delivery_style: "classical" | "agile" | "hybrid";
  delivery_pinning_mode: "profile" | "string" | "default";
  delivery_profile_pinned: string | null;
  delivery_profile_effective_path: string | null;
  clarifications_needed: Clarification[];
  generated_at: string;
}

function loadConfig(): RawConfig | null {
  if (!existsSync(CONFIG_PATH)) return null;
  const raw = yaml.load(readFileSync(CONFIG_PATH, "utf-8"));
  if (typeof raw !== "object" || raw === null) {
    throw new Error(`project.yaml: top-level must be a mapping (${CONFIG_PATH})`);
  }
  return raw as RawConfig;
}

function writeEffective(contextDir: string, name: string, profile: MergedProfile): string {
  const out = join(contextDir, `${name}.json`);
  writeFileSync(out, JSON.stringify(profile, null, 2) + "\n");
  return out;
}

async function main(args: string[]): Promise<number> {
  if (args.length < 1) {
    process.stderr.write("usage: resolve-project-profiles.ts <run-context-dir>\n");
    return 2;
  }
  const contextDir = resolve(args[0]);
  mkdirSync(contextDir, { recursive: true });

  const cfg = loadConfig();
  const summary: ResolutionSummary = {
    config_path: CONFIG_PATH,
    industry_profile_pinned: null,
    industry_profile_effective_path: null,
    tech_pinning_mode: "none",
    tech_profile_pinned_or_aspects: null,
    tech_profile_effective_path: null,
    fixture: null,
    delivery_style: "hybrid",
    delivery_pinning_mode: "default",
    delivery_profile_pinned: null,
    delivery_profile_effective_path: null,
    clarifications_needed: [],
    generated_at: new Date().toISOString(),
  };

  if (cfg === null) {
    summary.clarifications_needed.push({
      source: "resolve-project-profiles",
      question:
        "No .specorigin/configs/project.yaml found. Pin an industry profile and a tech profile " +
        "(umbrella) or a project_description block, OR confirm the run should proceed without " +
        "profile context.",
    });
    writeFileSync(
      join(contextDir, "resolution-summary.json"),
      JSON.stringify(summary, null, 2) + "\n",
    );
    process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
    return 0;
  }

  summary.fixture = cfg.fixture ?? null;

  // --- Delivery resolution ------------------------------------------------
  // Two pinning modes (mutually exclusive — schema enforces this):
  //   (a) profiles.delivery: <name>  → load + merge the delivery profile, derive
  //                                     delivery_style from the profile's required field.
  //   (b) delivery_style: <value>    → simpler shortcut; no profile loaded.
  //   default: hybrid                  when neither is set.
  const hasDeliveryProfile = Boolean(cfg.profiles?.delivery);
  const hasDeliveryString = Boolean(cfg.delivery_style);

  if (hasDeliveryProfile && hasDeliveryString) {
    throw new Error(
      "project.yaml: profiles.delivery and delivery_style are mutually exclusive. " +
        "Pin one or the other, not both.",
    );
  }

  if (hasDeliveryProfile) {
    const name = cfg.profiles!.delivery!;
    summary.delivery_pinning_mode = "profile";
    summary.delivery_profile_pinned = name;
    try {
      const merged = loadProfile(`delivery/${name}`);
      summary.delivery_profile_effective_path = writeEffective(
        contextDir,
        "delivery-profile-effective",
        merged,
      );
      // Derive delivery_style from the merged profile's required field.
      const mergedStyle = (merged as { delivery_style?: "classical" | "agile" | "hybrid" })
        .delivery_style;
      if (mergedStyle !== "classical" && mergedStyle !== "agile" && mergedStyle !== "hybrid") {
        throw new Error(
          `delivery profile "${name}" missing required delivery_style field ` +
            `(must be one of classical | agile | hybrid)`,
        );
      }
      summary.delivery_style = mergedStyle;
    } catch (err) {
      throw new Error(
        `delivery profile resolution failed for "${name}": ${(err as Error).message}`,
      );
    }
  } else if (hasDeliveryString) {
    summary.delivery_pinning_mode = "string";
    summary.delivery_style = cfg.delivery_style!;
  }
  // else: default mode — summary.delivery_style stays "hybrid", path stays null.

  // --- Industry profile resolution ----------------------------------------
  if (cfg.profiles?.industry) {
    const name = cfg.profiles.industry;
    summary.industry_profile_pinned = name;
    try {
      const merged = loadProfile(`industry/${name}`);
      summary.industry_profile_effective_path = writeEffective(
        contextDir,
        "industry-profile-effective",
        merged,
      );
    } catch (err) {
      throw new Error(
        `industry profile resolution failed for "${name}": ${(err as Error).message}`,
      );
    }
  } else {
    summary.clarifications_needed.push({
      source: "resolve-project-profiles",
      question:
        "No industry profile is pinned. Add `profiles.industry: <name>` to .specorigin/configs/project.yaml " +
        "(e.g. small-business-saas, medical-software-de, fintech-eu) or accept generic-baseline output.",
      proposal: "small-business-saas",
    });
  }

  // --- Tech profile resolution --------------------------------------------
  const hasTechUmbrella = Boolean(cfg.profiles?.tech);
  const hasProjectDescription = Boolean(
    cfg.project_description && Object.keys(cfg.project_description).length > 0,
  );

  if (hasTechUmbrella && hasProjectDescription) {
    throw new Error(
      "project.yaml: profiles.tech (umbrella) and project_description block are mutually " +
        "exclusive. Pin one or the other, not both.",
    );
  }

  if (hasTechUmbrella) {
    const name = cfg.profiles!.tech!;
    summary.tech_pinning_mode = "umbrella";
    summary.tech_profile_pinned_or_aspects = name;
    try {
      const merged = loadProfile(`tech/${name}`);
      summary.tech_profile_effective_path = writeEffective(
        contextDir,
        "tech-profile-effective",
        merged,
      );
    } catch (err) {
      throw new Error(
        `tech profile resolution failed for umbrella "${name}": ${(err as Error).message}`,
      );
    }
  } else if (hasProjectDescription) {
    summary.tech_pinning_mode = "project-description";
    summary.tech_profile_pinned_or_aspects = cfg.project_description!;
    try {
      const merged = composeProjectTechProfile(cfg.project_description!);
      summary.tech_profile_effective_path = writeEffective(
        contextDir,
        "tech-profile-effective",
        merged,
      );
    } catch (err) {
      throw new Error(
        `tech profile resolution failed for project description: ${(err as Error).message}`,
      );
    }
  } else {
    summary.clarifications_needed.push({
      source: "resolve-project-profiles",
      question:
        "No tech profile is pinned. Either set `profiles.tech: <umbrella-name>` or declare a " +
        "`project_description` block in .specorigin/configs/project.yaml. The skill defaults " +
        "will be used otherwise.",
    });
  }

  // --- Emit summary -------------------------------------------------------
  writeFileSync(
    join(contextDir, "resolution-summary.json"),
    JSON.stringify(summary, null, 2) + "\n",
  );
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
  return 0;
}

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1].endsWith("resolve-project-profiles.ts");
if (isMain) {
  main(process.argv.slice(2)).then(rc => process.exit(rc)).catch(err => {
    process.stderr.write(`ERROR: ${(err as Error).message}\n`);
    process.exit(1);
  });
}
