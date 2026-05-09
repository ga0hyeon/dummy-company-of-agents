#!/usr/bin/env node
/**
 * IT Job Persona Generator
 * Generates 5 role-appropriate personas per job (15 jobs x 5 = 75 total).
 * Outputs one Markdown file per persona under personas/<job>/<index>_<name>.md
 *
 * Usage: node persona_generator.js
 * Requires: Node.js 18+ (built-in fetch)
 */

const fs   = require("fs");
const path = require("path");

// --- Config ----------------------------------------------------------------
const API_URL          = "http://localhost:1234/api/v1/chat";
const MODEL            = "qwen/qwen3-8b";
const OUTPUT_DIR       = path.resolve("personas");
const PERSONAS_PER_JOB = 5;
const MAX_ATTEMPTS     = 10;

const SYSTEM_PROMPT =
  "You are a personality profile generator for IT professionals.\n" +
  "Output ONLY a raw JSON array — no markdown fences, no commentary, no text outside the array.";

// --- Job roles -------------------------------------------------------------
const JOBS = [
  "Software Engineer",
  "Database Architect",
  "Data Architect",
  "Solutions Architect",
  "Data Scientist",
  "DevOps Engineer",
  "Security Engineer",
  "IT Planner",
  "UI Designer",
  "System Operator",
  "Network Engineer",
  "QA Engineer",
  "Product Manager",
  "IT Consultant",
  "AI Researcher",
];

// --- Per-role personality hints (injected into the prompt) -----------------
const JOB_TRAIT_HINTS = {
  "Software Engineer":   "logical thinking, strong problem-solving focus, self-directed learning, detail-oriented",
  "Database Architect":  "systematic structural design, high perfectionism, analytical mindset, long-term perspective",
  "Data Architect":      "abstract design ability, analytical thinking, consistency pursuit, broad technical understanding",
  "Solutions Architect": "communication skills, broad technical vision, business acumen, leadership",
  "Data Scientist":      "statistical and mathematical thinking, intellectual curiosity, creative insight generation, tenacity",
  "DevOps Engineer":     "automation obsession, preference for fast feedback loops, collaborative, change-embracing",
  "Security Engineer":   "skeptical thinking, meticulousness, threat modeling, high sense of responsibility",
  "IT Planner":          "empathy, communication, big-picture thinking, stakeholder coordination",
  "UI Designer":         "aesthetic sensibility, user empathy, creativity, openness to feedback",
  "System Operator":     "stability-seeking, procedure adherence, rapid incident response, high accountability",
  "Network Engineer":    "structural thinking, meticulous documentation, calm under failure, patience",
  "QA Engineer":         "perfectionism, critical perspective, reproducibility focus, systematic verification",
  "Product Manager":     "balance of empathy/leadership/business sense, prioritization, stakeholder management",
  "IT Consultant":       "adaptability, cross-domain understanding, persuasiveness, fast learning",
  "AI Researcher":       "intellectual curiosity, abstract thinking, experimental mindset, deep concentration",
};

// --- Personality axes (exact keys used in the scores JSON object) ----------
const SCORE_AXES = [
  "extraversion", "empathy", "cooperativeness",
  "emotional_stability", "optimism", "self_control",
  "openness", "analytical_thinking", "creativity", "abstract_thinking",
  "conscientiousness", "risk_taking", "autonomy", "perfectionism",
  "altruism", "idealism", "intrinsic_motivation",
  "change_orientation", "self_confidence", "future_orientation",
];

// Display metadata for Markdown rendering
const AXIS_META = {
  extraversion:         { category: "Social",     label: "Extraversion",         scale: "introvert <> extrovert"      },
  empathy:              { category: "Social",     label: "Empathy",              scale: "cold <> empathetic"          },
  cooperativeness:      { category: "Social",     label: "Cooperativeness",      scale: "competitive <> cooperative"  },
  emotional_stability:  { category: "Emotional",  label: "Emotional Stability",  scale: "unstable <> stable"          },
  optimism:             { category: "Emotional",  label: "Optimism",             scale: "pessimistic <> optimistic"   },
  self_control:         { category: "Emotional",  label: "Self-Control",         scale: "impulsive <> disciplined"    },
  openness:             { category: "Cognitive",  label: "Openness",             scale: "closed <> open"              },
  analytical_thinking:  { category: "Cognitive",  label: "Analytical Thinking",  scale: "intuitive <> analytical"     },
  creativity:           { category: "Cognitive",  label: "Creativity",           scale: "conventional <> creative"    },
  abstract_thinking:    { category: "Cognitive",  label: "Abstract Thinking",    scale: "concrete <> abstract"        },
  conscientiousness:    { category: "Behavioral", label: "Conscientiousness",    scale: "spontaneous <> planful"      },
  risk_taking:          { category: "Behavioral", label: "Risk-Taking",          scale: "risk-averse <> risk-taking"  },
  autonomy:             { category: "Behavioral", label: "Autonomy",             scale: "dependent <> autonomous"     },
  perfectionism:        { category: "Behavioral", label: "Perfectionism",        scale: "laid-back <> perfectionist"  },
  altruism:             { category: "Values",     label: "Altruism",             scale: "self-focused <> altruistic"  },
  idealism:             { category: "Values",     label: "Idealism",             scale: "materialistic <> idealistic" },
  intrinsic_motivation: { category: "Values",     label: "Intrinsic Motivation", scale: "external <> internal"        },
  change_orientation:   { category: "Values",     label: "Change Orientation",   scale: "traditional <> change-seeking"},
  self_confidence:      { category: "Values",     label: "Self-Confidence",      scale: "humble <> confident"         },
  future_orientation:   { category: "Values",     label: "Future Orientation",   scale: "present <> future-focused"   },
};

// --- Utilities -------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function safeName(str) {
  return str.replace(/[\\/*?:"<>|]/g, "").trim().replace(/\s+/g, "_").slice(0, 50) || "item";
}

// --- Prompt builder --------------------------------------------------------
function buildPrompt(job, usedNames) {
  const hint    = JOB_TRAIT_HINTS[job] ?? "";
  const usedStr = usedNames.length ? usedNames.join(", ") : "none";

  const axisLines = SCORE_AXES.map((ax) => {
    const { category, label, scale } = AXIS_META[ax];
    return `  "${ax}" [${category}] ${label}: 1=low (${scale}) 5=high`;
  }).join("\n");

  return (
    `Generate ${PERSONAS_PER_JOB} distinct persona profiles for IT professionals with the role: "${job}".\n` +
    `\n` +
    `Trait hints for this role: ${hint}\n` +
    `\n` +
    `Already used persona names — do NOT reuse: ${usedStr}\n` +
    `\n` +
    `Rules:\n` +
    `1. Every persona must have "job" set to exactly "${job}".\n` +
    `2. Create DIVERSE personality patterns within the same role\n` +
    `   (e.g. introverted vs extroverted, analytical vs intuitive).\n` +
    `3. Assign an integer 1-5 for each of the 20 axes listed below.\n` +
    `4. Scores must be internally consistent and feel like a real person.\n` +
    `5. Never reuse a name from the list above.\n` +
    `\n` +
    `Personality axes:\n` +
    `${axisLines}\n` +
    `\n` +
    `Respond with ONLY this JSON array (no extra text, no markdown fences):\n` +
    `\n` +
    `[\n` +
    `  {\n` +
    `    "job": "${job}",\n` +
    `    "name": "Short nickname or archetype label",\n` +
    `    "summary": "One-sentence profile summary",\n` +
    `    "scores": {\n` +
    `      "extraversion": 3, "empathy": 4, "cooperativeness": 2,\n` +
    `      "emotional_stability": 3, "optimism": 4, "self_control": 3,\n` +
    `      "openness": 4, "analytical_thinking": 3, "creativity": 5, "abstract_thinking": 3,\n` +
    `      "conscientiousness": 2, "risk_taking": 3, "autonomy": 4, "perfectionism": 3,\n` +
    `      "altruism": 3, "idealism": 4, "intrinsic_motivation": 5,\n` +
    `      "change_orientation": 4, "self_confidence": 3, "future_orientation": 4\n` +
    `    },\n` +
    `    "success_reason": "Why this person succeeds in the ${job} role",\n` +
    `    "key_traits": ["Trait 1", "Trait 2", "Trait 3"],\n` +
    `    "inner_tension": "Core internal conflict this person experiences",\n` +
    `    "work_style": "How this person approaches their daily work",\n` +
    `    "growth_and_risk": "Growth potential and main professional risks"\n` +
    `  }\n` +
    `]`
  );
}

// --- API call --------------------------------------------------------------
async function callApi(system, user, retries = 3) {
  const body = JSON.stringify({ model: MODEL, system_prompt: system, input: user });

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(120_000),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);

      const data = await res.json();

      // LM Studio: output is an array of { type, content } blocks
      if (Array.isArray(data.output)) {
        const msg = data.output.find((b) => b.type === "message");
        if (msg?.content) return msg.content;
        return data.output.map((b) => b.content ?? "").join("\n");
      }

      // LM Studio: output is a plain string
      if (typeof data.output === "string") return data.output;

      // OpenAI-compatible response
      if (data.choices?.[0]?.message?.content) return data.choices[0].message.content;

      return JSON.stringify(data);

    } catch (err) {
      console.error(`  [attempt ${attempt}/${retries}] Error: ${err.message}`);
      if (attempt < retries) await sleep(3_000 * attempt);
    }
  }
  return null;
}

// --- JSON extraction -------------------------------------------------------
function extractJson(text) {
  text = text
    .trim()
    .replace(/```(?:json)?\s*/g, "")
    .replace(/```\s*$/g, "")
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    .trim();

  const match = text.match(/\[[\s\S]*\]/);
  if (match) {
    try { return JSON.parse(match[0]); } catch {}
  }
  try { return JSON.parse(text); } catch {}
  return null;
}

// --- Validation ------------------------------------------------------------
function validatePersona(p, expectedJob) {
  const required = ["job", "name", "summary", "scores",
    "success_reason", "key_traits", "inner_tension", "work_style", "growth_and_risk"];

  const missing = required.filter((k) => !(k in p));
  if (missing.length) {
    console.warn(`    Validation failed - missing fields: ${missing.join(", ")}`);
    return false;
  }

  if (p.job !== expectedJob) {
    console.warn(`    Validation failed - job mismatch: expected="${expectedJob}", got="${p.job}"`);
    return false;
  }

  const s   = p.scores ?? {};
  const bad = SCORE_AXES.filter(
    (ax) => !(ax in s) || !Number.isInteger(s[ax]) || s[ax] < 1 || s[ax] > 5
  );
  if (bad.length) {
    console.warn(`    Validation failed - bad score axes: ${bad.join(", ")}`);
    return false;
  }

  return true;
}

// --- Markdown renderer -----------------------------------------------------
function toMarkdown(p, job, indexInJob) {
  const s      = p.scores;
  const traits = p.key_traits.map((t) => `- ${t}`).join("\n");

  const avg = (keys) =>
    (keys.reduce((sum, k) => sum + s[k], 0) / keys.length).toFixed(1);

  const avgSocial    = avg(["extraversion", "empathy", "cooperativeness"]);
  const avgEmotional = avg(["emotional_stability", "optimism", "self_control"]);
  const avgCognitive = avg(["openness", "analytical_thinking", "creativity", "abstract_thinking"]);
  const avgBehavioral= avg(["conscientiousness", "risk_taking", "autonomy", "perfectionism"]);
  const avgValues    = avg(["altruism", "idealism", "intrinsic_motivation",
                            "change_orientation", "self_confidence", "future_orientation"]);
  const avgTotal     = (SCORE_AXES.reduce((sum, k) => sum + s[k], 0) / SCORE_AXES.length).toFixed(1);

  const scoreRows = SCORE_AXES.map((ax) => {
    const { category, label } = AXIS_META[ax];
    return `| ${category} | ${label} | ${s[ax]} |`;
  }).join("\n");

  return [
    `# ${p.name}`,
    ``,
    `> ${p.summary}`,
    ``,
    `**Role:** ${job}`,
    `**Index:** ${indexInJob} / ${PERSONAS_PER_JOB}`,
    ``,
    `---`,
    ``,
    `## Category Averages`,
    ``,
    `| Category   | Average |`,
    `|------------|:-------:|`,
    `| Social     | ${avgSocial}     |`,
    `| Emotional  | ${avgEmotional}  |`,
    `| Cognitive  | ${avgCognitive}  |`,
    `| Behavioral | ${avgBehavioral} |`,
    `| Values     | ${avgValues}     |`,
    `| **Overall**| **${avgTotal}**  |`,
    ``,
    `---`,
    ``,
    `## Score Breakdown`,
    ``,
    `| Category | Axis | Score |`,
    `|----------|------|:-----:|`,
    scoreRows,
    ``,
    `---`,
    ``,
    `## Why This Person Succeeds as a ${job}`,
    ``,
    p.success_reason,
    ``,
    `## Key Traits`,
    ``,
    traits,
    ``,
    `## Inner Tension`,
    ``,
    p.inner_tension,
    ``,
    `## Work Style`,
    ``,
    p.work_style,
    ``,
    `## Growth Potential & Risks`,
    ``,
    p.growth_and_risk,
    ``,
  ].join("\n");
}

// --- Per-job generation ----------------------------------------------------
async function generateForJob(job, globalUsedNames) {
  const jobDir = path.join(OUTPUT_DIR, safeName(job));
  fs.mkdirSync(jobDir, { recursive: true });

  const savedNames = [];
  let attempts     = 0;

  while (savedNames.length < PERSONAS_PER_JOB && attempts < MAX_ATTEMPTS) {
    attempts++;
    const allUsed = [...globalUsedNames, ...savedNames];
    console.log(`  [${job}] Calling API... (${savedNames.length}/${PERSONAS_PER_JOB} done, attempt ${attempts})`);

    const raw = await callApi(SYSTEM_PROMPT, buildPrompt(job, allUsed));
    if (!raw) {
      console.error(`  [${job}] API call failed. Waiting 30s before retry...`);
      await sleep(30_000);
      continue;
    }

    const personas = extractJson(raw);
    if (!personas) {
      console.error(`  [${job}] JSON parse failed. Raw output:\n  ${raw.slice(0, 300)}\n  Retrying...`);
      await sleep(5_000);
      continue;
    }

    for (const p of personas) {
      if (savedNames.length >= PERSONAS_PER_JOB) break;

      if (!validatePersona(p, job)) {
        console.warn(`  [${job}] Skipping invalid persona: ${p?.name ?? "?"}`);
        continue;
      }

      if (allUsed.includes(p.name)) {
        console.warn(`  [${job}] Duplicate name, skipping: ${p.name}`);
        continue;
      }

      const indexInJob = savedNames.length + 1;
      const filename   = `${String(indexInJob).padStart(2, "0")}_${safeName(p.name)}.md`;
      const filepath   = path.join(jobDir, filename);

      fs.writeFileSync(filepath, toMarkdown(p, job, indexInJob), "utf-8");
      savedNames.push(p.name);
      console.log(`  [${job}] Saved: ${path.relative(OUTPUT_DIR, filepath)}`);
    }

    if (savedNames.length < PERSONAS_PER_JOB) await sleep(2_000);
  }

  if (savedNames.length < PERSONAS_PER_JOB) {
    console.warn(`  [${job}] Warning: only ${savedNames.length}/${PERSONAS_PER_JOB} personas generated.`);
  }

  return savedNames;
}

// --- Main ------------------------------------------------------------------
async function main() {
  if (typeof fetch === "undefined") {
    console.error("Error: Node.js 18+ is required (built-in fetch not found).");
    process.exit(1);
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const totalTarget = JOBS.length * PERSONAS_PER_JOB;
  console.log(`Output directory : ${OUTPUT_DIR}`);
  console.log(`Target           : ${JOBS.length} jobs x ${PERSONAS_PER_JOB} personas = ${totalTarget} total\n`);
  console.log("Job list:");
  JOBS.forEach((job, i) => console.log(`  ${String(i + 1).padStart(2)}. ${job}`));
  console.log();

  const globalUsedNames = [];
  let totalSaved        = 0;

  for (let i = 0; i < JOBS.length; i++) {
    const job = JOBS[i];
    console.log(`\n${"=".repeat(60)}`);
    console.log(`[${i + 1}/${JOBS.length}] Job: ${job}`);
    console.log("=".repeat(60));

    const saved = await generateForJob(job, globalUsedNames);
    globalUsedNames.push(...saved);
    totalSaved += saved.length;

    console.log(`[${i + 1}/${JOBS.length}] ${job} done: ${saved.length} saved (total ${totalSaved}/${totalTarget})`);

    if (i < JOBS.length - 1) await sleep(3_000);
  }

  console.log(`\n${"=".repeat(60)}`);
  console.log(`Done! ${totalSaved} personas saved to '${OUTPUT_DIR}/'`);
  console.log("Structure: personas/<job>/<index>_<name>.md");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});