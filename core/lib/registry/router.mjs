import { sha256 } from "../governance/util.mjs";

const STOPWORDS = new Set([
  "a", "about", "after", "again", "all", "also", "am", "an", "and", "any", "are", "as", "at",
  "be", "because", "been", "before", "being", "between", "both", "but", "by",
  "can", "could", "did", "do", "does", "doing", "done", "down", "during",
  "each", "few", "for", "from", "further", "had", "has", "have", "having", "he", "her", "here",
  "hers", "herself", "him", "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its",
  "itself", "just", "me", "more", "most", "my", "myself", "no", "nor", "not", "now", "of", "off",
  "on", "once", "only", "or", "other", "our", "ours", "ourselves", "out", "over", "own", "same",
  "she", "should", "so", "some", "such", "than", "that", "the", "their", "theirs", "them",
  "themselves", "then", "there", "these", "they", "this", "those", "through", "to", "too",
  "under", "until", "up", "very", "was", "we", "were", "what", "when", "where", "which",
  "while", "who", "whom", "why", "will", "with", "would", "you", "your", "yours", "yourself",
  "yourselves", "please", "help", "need", "want", "make", "use", "using", "build", "get",
  "task", "work", "project", "code", "skill", "skills", "file", "files", "app", "application",
]);

const TASK_RULES = [
  { type: "route", patterns: [/\bwhich skill\b/, /\bskill (?:for|to use)\b/, /\broute (?:this|it|the task)\b/, /\brouter\b/, /\bskill selection\b/, /\brecommend a skill\b/] },
  { type: "plan", patterns: [/\bplan\b/, /\bplanning\b/, /\broadmap\b/, /\bstrategy\b/, /\bbreak (?:it |this )?down\b/, /\bapproach\b/] },
  { type: "specify", patterns: [/\bspec\b/, /\bspecification\b/, /\brequirements?\b/, /\bproposal\b/, /\bpropose\b/, /\bquestionnaire\b/] },
  { type: "implement", patterns: [/\bimplement\b/, /\bbuild\b/, /\bcreate\b/, /\badd\b/, /\brefactor\b/, /\bdevelop\b/, /\bmodify\b/, /\bwrite code\b/, /\bset up\b/] },
  { type: "review", patterns: [/\breview\b/, /\breviewing\b/, /\bcritique\b/, /\baudit\b/] },
  { type: "debug", patterns: [/\bdebug\b/, /\bdiagnos\w*\b/, /\bbug\b/, /\bbroken\b/, /\bfail\w*\b/, /\berror\b/, /\bcrash\w*\b/, /\bthrow\w*\b/, /\bregression\b/, /\bflaky\b/, /\bstuck\b/, /\bnot working\b/, /\bdoesn't work\b/] },
  { type: "test", patterns: [/\btest\w*\b/, /\btdd\b/, /\bcoverage\b/, /\bred green\b/, /\bassert\w*\b/] },
  { type: "design", patterns: [/\bdesign\b/, /\bui\b/, /\bux\b/, /\bvisual\b/, /\bstyle\w*\b/, /\bstyling\b/, /\btypography\b/, /\blayout\b/, /\btheme\b/, /\bresponsive\b/, /\blook\b/, /\bfeel better\b/, /\bpolish\b/] },
  { type: "motion", patterns: [/\banimat\w*\b/, /\bmotion\b/, /\btransition\w*\b/, /\bgesture\w*\b/, /\bstagger\b/, /\bchoreograph\w*\b/, /\bspring\b/, /\beasing\b/, /\bhover\b/, /\bpress\b/, /\bmicro[- ]interaction\b/, /\bjank\w*\b/, /\bchoppy\b/, /\bstutter\w*\b/, /\bdrops? frames?\b/, /\bcrossfade\b/] },
  { type: "copywriting", patterns: [/\bcopywriting\b/, /\bcopy\b/, /\bheadline\b/, /\btagline\b/, /\bmicrocopy\b/, /\bbutton labels?\b/, /\berror messages?\b/] },
  { type: "research", patterns: [/\bresearch\b/, /\binvestigat\w*\b/, /\bcompare\b/, /\bwhich .* (?:should|to use)\b/, /\bfind out\b/, /\blook up\b/, /\bprior art\b/, /\binspiration\b/, /\bevaluat\w* options?\b/] },
  { type: "migrate", patterns: [/\bmigrat\w*\b/, /\bport\w*\b/, /\brewrite .* in\b/, /\bconvert .* to\b/] },
  { type: "security", patterns: [/\bsecurity\b/, /\bvulnerab\w*\b/, /\bthreat model\b/, /\bpen ?test\w*\b/, /\bexploit\w*\b/, /\bauth\w*\b/, /\bcsrf\b/, /\bcors\b/, /\bjwt\b/, /\boidc\b/, /\bsecrets?\b/, /\bsupply chain\b/] },
  { type: "performance", patterns: [/\bperformance\b/, /\bperf\b/, /\bslow\b/, /\blatency\b/, /\bthroughput\b/, /\bmemory\b/, /\ballocation\w*\b/, /\bbinary size\b/, /\boptimi[sz]\w*\b/, /\bprofil\w*\b/, /\bbenchmark\w*\b/, /\bframe rate\b/, /\bfps\b/] },
  { type: "architecture", patterns: [/\barchitecture\b/, /\barchitectural\b/, /\bmodules?\b/, /\binterfaces?\b/, /\bseams?\b/, /\bdeep modules?\b/, /\bcrate layout\b/, /\bworkspace\b/] },
  { type: "release", patterns: [/\brelease\b/, /\bpublish\b/, /\bsemver\b/, /\bversion bump\b/, /\bbreaking change\b/, /\bpr body\b/, /\bpull request description\b/, /\byank\b/] },
  { type: "ops", patterns: [/\bdeploy\w*\b/, /\boperat\w*\b/, /\bobservability\b/, /\btelemetry\b/, /\blogging\b/, /\bmetrics\b/, /\bmonitor\w*\b/, /\bbuild config\b/, /\bprovision\w*\b/, /\bcutover\b/, /\bwizard\b/] },
  { type: "setup", patterns: [/\bset ?up\b/, /\bconfigur\w*\b/, /\binstall\w*\b/, /\bbootstrap\b/, /\binitiali[sz]\w*\b/] },
  { type: "handoff", patterns: [/\bhandoff\b/, /\bhand off\b/] },
  { type: "retro", patterns: [/\bretrospective\b/, /\bretro\b/] },
  { type: "teach", patterns: [/\bteach\b/, /\btutorial\b/, /\bexplain\b/, /\blearn\b/] },
  { type: "prototype", patterns: [/\bprototype\b/, /\bspike\b/, /\bthrowaway\b/] },
  { type: "triage", patterns: [/\btriage\b/, /\bissues?\b/, /\bexternal prs?\b/] },
  { type: "discover", patterns: [/\bwhich .* (?:library|crate|package|framework)\b/, /\bcompare .* (?:libraries|crates|packages|frameworks)\b/, /\bdiscover\b/, /\bfind a .* (?:library|crate|package|framework)\b/, /\bpick .* library\b/] },
  { type: "docs", patterns: [/\bdocument(?:ation|s)?\b/, /\breadme\b/, /\badr\b/, /\bglossary\b/, /\brustdoc\b/, /\bwrite a skill\b/, /\bskill\.md\b/, /\bagents\.md\b/, /\bclaude\.md\b/, /\binstruction file\b/, /\bcomment\w*\b/] },
  { type: "audit", patterns: [/\baudit\w*\b/, /\bfull review\b/, /\bdeep review\b/] },
  { type: "learn", patterns: [/\blearn\b/, /\bteach me\b/, /\bexplain\b/] },
  { type: "explore", patterns: [/\bexplore\b/, /\bwayfinder\b/, /\bfog\b/] },
];

const STACK_RULES = [
  { stack: "rust", patterns: [/\brust\b/, /\bcargo\b/, /\bcrates?\.io\b/, /\baxum\b/, /\btokio\b/, /\bactix\b/, /\bclap\b/, /\b\.rs\b/] },
  { stack: "cargo", patterns: [/\bcargo\b/, /\bcargo\.(?:toml|lock)\b/] },
  { stack: "java", patterns: [/\bjava\b/, /\bmaven\b/, /\bgradle\b/, /\bjunit\b/, /\blombok\b/] },
  { stack: "maven", patterns: [/\bmaven\b/] },
  { stack: "gradle", patterns: [/\bgradle\b/] },
  { stack: "react-native", patterns: [/\breact native\b/, /\bexpo\b/, /\breanimated\b/] },
  { stack: "expo", patterns: [/\bexpo\b/] },
  { stack: "react", patterns: [/\breact\b/, /\bnext\.js\b/, /\bjsx\b/, /\btsx\b/, /\bsonner\b/] },
  { stack: "swift", patterns: [/\bswift\b/, /\bxcode\b/] },
  { stack: "ios", patterns: [/\bios\b/, /\biphone\b/, /\bipad\b/] },
  { stack: "android", patterns: [/\bandroid\b/, /\bkotlin\b/] },
  { stack: "kotlin", patterns: [/\bkotlin\b/] },
  { stack: "macos", patterns: [/\bmacos\b/] },
  { stack: "web", patterns: [/\bweb\b/, /\bwebsite\b/, /\bweb app\b/, /\blanding page\b/, /\bfrontend\b/, /\bfront-end\b/, /\bui\b/, /\bux\b/, /\bbrowser\b/, /\bdashboard\b/, /\bcss\b/, /\bhtml\b/, /\btailwind\b/] },
  { stack: "frontend", patterns: [/\bfrontend\b/, /\bfront-end\b/, /\bcomponent\b/, /\bcss\b/, /\bhtml\b/, /\btailwind\b/, /\breact\b/] },
  { stack: "mobile", patterns: [/\bmobile\b/, /\bphone\b/, /\bios\b/, /\bandroid\b/, /\bpwa\b/] },
  { stack: "cli", patterns: [/\bcli\b/, /\bcommand[- ]line\b/, /\bterminal\b/, /\bstdin\b/, /\bstdout\b/] },
  { stack: "database", patterns: [/\bsqlx\b/, /\bdiesel\b/, /\bseaorm\b/, /\bdatabase\b/, /\bpostgres\b/, /\bmysql\b/, /\bsql\b/] },
  { stack: "embedded", patterns: [/\bembedded\b/, /\bno_std\b/, /\bfirmware\b/, /\bmcu\b/, /\bembassy\b/, /\bprobe-rs\b/] },
  { stack: "network", patterns: [/\bhttp client\b/, /\bnetwork\b/, /\breqwest\b/] },
  { stack: "http", patterns: [/\bhttp\b/, /\brest api\b/, /\bapi endpoint\b/, /\breqwest\b/] },
  { stack: "api", patterns: [/\bapi\b/, /\brest api\b/, /\bpublic api\b/] },
  { stack: "ffi", patterns: [/\bffi\b/, /\bunsafe\b/, /\bc abi\b/, /\bforeign function\b/] },
  { stack: "dsh", patterns: [/\bdsh\b/, /\bdeepseek harness\b/] },
  { stack: "openspec", patterns: [/\bopenspec\b/] },
  { stack: "apple", patterns: [/\bapple\b/, /\bios\b/, /\bmacos\b/] },
];

function stem(word) {
  const value = word.toLowerCase();
  if (value.length > 4 && value.endsWith("ies")) return `${value.slice(0, -3)}y`;
  if (value.length > 3 && value.endsWith("s") && !value.endsWith("ss")) return value.slice(0, -1);
  return value;
}

function tokensFor(text) {
  return String(text)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

function normalizeText(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsPhrase(normalized, phrase) {
  if (!phrase) return false;
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(phrase)}([^a-z0-9]|$)`).test(normalized);
}

function matchedPatterns(normalized, patterns) {
  return patterns.some((pattern) => pattern.test(normalized));
}

function intersection(left, right) {
  return [...left].filter((item) => right.has(item));
}

function detectFromRules(normalized, rules, key) {
  const found = new Set();
  for (const rule of rules) {
    if (matchedPatterns(normalized, rule.patterns)) found.add(rule[key]);
  }
  return found;
}

function classifyComplexity(wordCount, taskTypes) {
  if (wordCount <= 4 && taskTypes.size === 0) return "trivial";
  if (wordCount <= 12 && taskTypes.size <= 2) return "simple";
  if (wordCount > 45 || taskTypes.size >= 4) return "complex";
  return "moderate";
}

function detailDomains(taskTypes, stacks) {
  const domains = new Set();
  if (["design", "motion", "copywriting", "prototype"].some((type) => taskTypes.has(type))) domains.add("design");
  if (["web", "frontend", "react", "react-native", "expo", "mobile"].some((stack) => stacks.has(stack))) domains.add("frontend");
  if (stacks.has("mobile") || ["react-native", "expo", "ios", "android"].some((stack) => stacks.has(stack))) domains.add("mobile");
  if (taskTypes.has("motion")) domains.add("motion");
  if (stacks.has("rust")) domains.add("rust");
  if (taskTypes.has("security")) domains.add("security");
  if (taskTypes.has("migrate")) domains.add("migration");
  if (stacks.has("openspec")) domains.add("openspec");
  if (taskTypes.has("test")) domains.add("testing");
  if (taskTypes.has("architecture")) domains.add("architecture");
  if (["plan", "handoff", "retro", "teach", "prototype", "triage", "route"].some((type) => taskTypes.has(type))) {
    domains.add("productivity");
  }
  if (["implement", "debug", "review", "test", "architecture", "performance", "docs"].some((type) => taskTypes.has(type))) {
    domains.add("engineering");
  }
  if (taskTypes.has("research")) domains.add("research");
  if (["ops", "release", "setup", "configure"].some((type) => taskTypes.has(type))) domains.add("ops");
  if (stacks.has("dsh") || taskTypes.has("route")) domains.add("meta");
  return domains;
}

function analyzeTask(text, hints = {}) {
  const raw = String(text ?? "");
  const normalized = normalizeText(raw);
  const rawTokens = tokensFor(raw);
  const stems = new Set(rawTokens.map(stem));
  const taskTypes = detectFromRules(normalized, TASK_RULES, "type");
  const stacks = detectFromRules(normalized, STACK_RULES, "stack");
  for (const value of hints.taskTypes ?? []) taskTypes.add(String(value));
  for (const value of hints.stack ?? []) stacks.add(String(value));
  const domains = detailDomains(taskTypes, stacks);
  for (const value of hints.domains ?? []) domains.add(String(value));
  const rawWords = raw.trim() ? raw.trim().split(/\s+/) : [];
  const complexity = hints.complexity
    ? String(hints.complexity)
    : classifyComplexity(rawWords.length, taskTypes);
  return {
    raw,
    normalized,
    tokens: rawTokens,
    stems,
    taskTypes,
    stacks,
    domains,
    complexity,
    wordCount: rawWords.length,
  };
}

function scoreSkill(skill, analysis) {
  const reasons = [];
  const idTokens = skill.id.split("-").filter((token) => token.length > 1).map(stem);
  const idTokenHits = [...new Set(idTokens)].filter((token) => analysis.stems.has(token));
  const idPhrase = normalizeText(skill.id);
  const exactMention = containsPhrase(analysis.normalized, idPhrase);
  let score = 0;

  if (exactMention) {
    score += 22;
    reasons.push(`exact skill name: ${skill.id}`);
  }
  if (idTokenHits.length > 0) {
    score += Math.min(12, idTokenHits.length * 4);
    reasons.push(`name terms: ${idTokenHits.join(", ")}`);
  }

  const taskHits = intersection(analysis.taskTypes, new Set(skill.taskTypes));
  if (taskHits.length > 0) {
    score += taskHits.length * 5;
    reasons.push(`task fit: ${taskHits.join(", ")}`);
  }
  const domainHits = intersection(analysis.domains, new Set(skill.domains));
  if (domainHits.length > 0) {
    score += Math.min(6, domainHits.length * 2);
    reasons.push(`domain fit: ${domainHits.join(", ")}`);
  }
  const stackHits = intersection(analysis.stacks, new Set(skill.stack));
  if (stackHits.length > 0) {
    score += Math.min(9, stackHits.length * 3);
    reasons.push(`stack fit: ${stackHits.join(", ")}`);
  } else if (skill.stack.length > 0 && analysis.stacks.size > 0) {
    score -= 3;
    reasons.push("stack mismatch penalty");
  }

  let keywordScore = 0;
  const keywordHits = [];
  for (const keyword of skill.keywords) {
    const phrase = normalizeText(keyword);
    if (!phrase) continue;
    const phraseTokens = phrase.split(" ").map(stem);
    const hit = containsPhrase(analysis.normalized, phrase)
      || (phraseTokens.length >= 2 && phraseTokens.every((token) => analysis.stems.has(token)));
    if (!hit) continue;
    keywordScore = Math.min(18, keywordScore + (phraseTokens.length > 1 ? 8 + Math.min(3, phraseTokens.length) : 8));
    keywordHits.push(keyword);
    if (keywordHits.length >= 3) break;
  }
  if (keywordHits.length > 0) {
    score += keywordScore;
    reasons.push(`keyword fit: ${keywordHits.join(", ")}`);
  }

  const descriptionStems = new Set(tokensFor(skill.description).map(stem));
  const descriptionHits = intersection(analysis.stems, descriptionStems);
  if (descriptionHits.length > 0) {
    score += Math.min(4, descriptionHits.length * 0.5);
    if (descriptionHits.length >= 3) reasons.push(`description terms: ${descriptionHits.slice(0, 4).join(", ")}`);
  }
  return { score, reasons, exactMention, idTokenHits, taskHits, domainHits, stackHits, keywordHits };
}

function candidateView(skill, score, reasons, extra = {}) {
  return {
    id: skill.id,
    name: skill.name,
    description: skill.description,
    score: Number(score.toFixed(2)),
    risk: skill.risk.classification,
    riskReasons: skill.risk.reasons,
    routingEligible: skill.routingEligible,
    domains: skill.domains,
    taskTypes: skill.taskTypes,
    stack: skill.stack,
    keywords: skill.keywords,
    sourceId: skill.sourceId,
    overlapGroup: skill.overlapGroup,
    conflicts: skill.conflicts,
    reasons,
    ...extra,
  };
}

function detectAlias(registry, rawLower, normalized) {
  for (const skill of registry.skills) {
    if (skill.status !== "retired") continue;
    const spaced = skill.id.replace(/-/g, " ");
    const slashPattern = new RegExp(`(^|[^a-z0-9])/${escapeRegExp(skill.id)}($|[^a-z0-9])`);
    const skillMention = new RegExp(`(^|[^a-z0-9])${escapeRegExp(skill.id)}([^a-z0-9]+)skill([^a-z0-9]|$)`);
    const spacedMention = new RegExp(`(^|[^a-z0-9])${escapeRegExp(spaced)}([^a-z0-9]+)skill([^a-z0-9]|$)`);
    if (slashPattern.test(rawLower) || skillMention.test(rawLower) || spacedMention.test(normalized)) {
      return { id: skill.id, replacement: skill.replacement, mode: skill.mode ?? null };
    }
  }
  return null;
}

function strongKeywordSignal(entry) {
  if (entry.keywordHits.length >= 2) return true;
  return entry.keywordHits.some((keyword) => normalizeText(keyword).split(" ").length >= 2);
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function createRouter(options = {}) {
  const registry = options.registry;
  if (!registry || !Array.isArray(registry.skills)) throw new Error("createRouter requires a valid skill registry");
  const cache = options.cache ?? new Map();
  const maxCacheEntries = Number.isInteger(options.maxCacheEntries) ? options.maxCacheEntries : 100;
  const registryHash = registry.registryHash ?? "";
  const routing = registry.routing ?? {};
  const minPrimaryScore = routing.minPrimaryScore ?? 5;
  const minSupportingScore = routing.minSupportingScore ?? 4;
  const maxSupporting = routing.maxSupporting ?? 2;
  const highConfidence = routing.highConfidence ?? { score: 10, margin: 4 };
  const mediumConfidence = routing.mediumConfidence ?? { score: 6, margin: 2 };

  function cacheKeyFor(analysis, hints) {
    const hintKey = {
      taskTypes: [...(hints.taskTypes ?? [])].sort(),
      stack: [...(hints.stack ?? [])].sort(),
      domains: [...(hints.domains ?? [])].sort(),
      complexity: hints.complexity ?? null,
    };
    return sha256(`${registryHash}\n${analysis.normalized}\n${JSON.stringify(hintKey)}`);
  }

  function finish(result) {
    return cloneJson(result);
  }

  function route(task, optionsInput = {}) {
    const text = String(task ?? "").trim();
    if (!text) throw new Error("route requires a non-empty task brief");
    const hints = optionsInput.hints ?? {};
    const analysis = analyzeTask(text, hints);
    const key = cacheKeyFor(analysis, hints);
    if (cache.has(key)) {
      const cached = cloneJson(cache.get(key));
      cached.cache = { key, hit: true };
      return finish(cached);
    }

    const alias = detectAlias(registry, text.toLowerCase(), analysis.normalized);
    const scored = [];
    for (const skill of registry.skills) {
      if (skill.status !== "active" || !skill.routingEligible) continue;
      const scoredSkill = scoreSkill(skill, analysis);
      if (alias && alias.replacement === skill.id) {
        scoredSkill.score += 20;
        scoredSkill.reasons.push(`retired alias replacement: ${alias.id}`);
      }
      scored.push({ skill, ...scoredSkill });
    }
    scored.sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      return left.skill.id.localeCompare(right.skill.id);
    });

    const ranked = scored.filter((entry) => entry.score > 0);
    const top = ranked[0] ?? null;
    const second = ranked[1] ?? null;
    const topScore = top?.score ?? 0;
    const secondScore = second?.score ?? 0;
    const margin = topScore - secondScore;
    let primaryEntry = null;
    if (alias?.replacement) {
      primaryEntry = ranked.find((entry) => entry.skill.id === alias.replacement) ?? null;
    }
    if (!primaryEntry) {
      primaryEntry = ranked.find((entry) => entry.exactMention && entry.score >= minPrimaryScore) ?? null;
    }
    if (!primaryEntry && top && topScore >= minPrimaryScore) primaryEntry = top;

    const primary = primaryEntry
      ? candidateView(primaryEntry.skill, primaryEntry.score, primaryEntry.reasons, { explicit: primaryEntry.exactMention })
      : null;

    const supporting = [];
    const coveredTaskTypes = new Set(primary?.taskTypes ?? []);
    if (primary) {
      for (const entry of ranked) {
        if (entry.skill.id === primary.id) continue;
        if (supporting.length >= maxSupporting) break;
        if (entry.score < minSupportingScore) continue;
        if (entry.score < Math.max(minSupportingScore, primary.score * 0.5)) continue;
        if (primary.conflicts.includes(entry.skill.id)) continue;
        if (primary.overlapGroup && primary.overlapGroup === entry.skill.overlapGroup) continue;
        const newTask = entry.taskHits.some((taskType) => !coveredTaskTypes.has(taskType));
        const stackSpecific = entry.stackHits.length > 0;
        const newStackSpecific = entry.stackHits.some((stack) => !primary.stack.includes(stack));
        const keywordSpecific = strongKeywordSignal(entry) && (newStackSpecific || newTask);
        if (!((newTask && stackSpecific) || keywordSpecific)) continue;
        supporting.push(candidateView(entry.skill, entry.score, entry.reasons, { explicit: entry.exactMention }));
        for (const taskType of entry.taskHits) coveredTaskTypes.add(taskType);
      }
    }

    const selectedIds = new Set([primary?.id, ...supporting.map((item) => item.id)].filter(Boolean));
    const alternatives = ranked
      .filter((entry) => !selectedIds.has(entry.skill.id))
      .slice(0, 2)
      .map((entry) => candidateView(entry.skill, entry.score, entry.reasons, { explicit: entry.exactMention }));
    const conflictPairs = [];
    const primaryConflicts = primary?.conflicts ?? [];
    for (const entry of ranked.slice(0, 4)) {
      if (entry.skill.id === primary?.id) continue;
      if (primaryConflicts.includes(entry.skill.id) || (primary && entry.skill.conflicts.includes(primary.id))) {
        conflictPairs.push({ left: primary.id, right: entry.skill.id });
      }
    }

    let level = "low";
    if (primary && topScore >= highConfidence.score && margin >= highConfidence.margin) level = "high";
    else if (primary && topScore >= mediumConfidence.score && margin >= mediumConfidence.margin) level = "medium";

    const uncertaintyReasons = [];
    if (!primary) uncertaintyReasons.push("no eligible skill reached the primary-score threshold");
    if (primary && margin < highConfidence.margin) {
      uncertaintyReasons.push(`score margin ${Number(margin.toFixed(2))} is below the high-confidence threshold ${highConfidence.margin}`);
    }
    if (primary && margin < mediumConfidence.margin && second) {
      uncertaintyReasons.push(`top two scores are close: ${primary.id} (${primary.score}) vs ${second.skill.id} (${second.score})`);
    }
    if (alias) uncertaintyReasons.push(`retired alias "${alias.id}" resolves to ${alias.replacement}${alias.mode ? ` (${alias.mode} mode)` : ""}`);
    if (primary && primary.explicit) uncertaintyReasons.push("the task explicitly names this skill");
    if (analysis.complexity === "trivial") uncertaintyReasons.push("the task brief is very short and task detection is weak");

    let subagent = "optional";
    let delegationReason = "Use the optional Skill Scout subagent only when the metadata shortlist still needs interpretation.";
    if (analysis.complexity === "trivial" || analysis.complexity === "simple") {
      subagent = "skip";
      delegationReason = "The task is short and simple; deterministic metadata routing is sufficient without a routing subagent.";
    } else if (primary && level === "high") {
      subagent = "skip";
      delegationReason = "Deterministic routing has a clear high-confidence result; no routing subagent is needed.";
    } else if (primary && level === "medium") {
      subagent = "skip";
      delegationReason = "Deterministic routing has a usable result; no routing subagent is needed.";
    }

    const result = {
      schemaVersion: 1,
      metadataOnly: true,
      skillBodiesLoaded: 0,
      registry: {
        schemaVersion: registry.schemaVersion,
        hash: registryHash,
        totalSkills: registry.skills.length,
      },
      task: {
        textHash: sha256(text),
        taskTypes: [...analysis.taskTypes],
        stack: [...analysis.stacks],
        domains: [...analysis.domains],
        complexity: analysis.complexity,
        wordCount: analysis.wordCount,
      },
      verdict: primary ? "recommend" : "no-match",
      primary,
      supporting,
      alternatives,
      confidence: {
        level,
        score: Number(topScore.toFixed(2)),
        margin: Number(margin.toFixed(2)),
      },
      uncertainty: {
        level: primary ? (level === "high" ? "low" : level === "medium" ? "medium" : "high") : "high",
        reasons: uncertaintyReasons,
      },
      delegation: {
        subagent,
        reason: delegationReason,
      },
      alias,
      conflicts: conflictPairs,
      overlapGroups: [...new Set([primary, ...supporting].filter(Boolean).map((item) => item.overlapGroup).filter(Boolean))],
      routing: {
        consideredSkills: scored.length,
        excludedRetired: registry.skills.filter((skill) => skill.status === "retired").length,
        excludedIneligible: registry.skills.filter((skill) => skill.status === "active" && !skill.routingEligible).length,
        scores: ranked.slice(0, 5).map((entry) => ({ id: entry.skill.id, score: Number(entry.score.toFixed(2)) })),
      },
      cache: { key, hit: false },
    };
    cache.set(key, cloneJson(result));
    if (cache.size > maxCacheEntries) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    return finish(result);
  }

  return {
    route,
    cache,
    registryHash,
    clearCache() {
      cache.clear();
    },
  };
}

function routeTask(registry, task, options = {}) {
  const router = createRouter({ registry, cache: options.cache, maxCacheEntries: options.maxCacheEntries });
  return router.route(task, options);
}

export {
  STOPWORDS,
  TASK_RULES,
  STACK_RULES,
  analyzeTask,
  createRouter,
  routeTask,
  scoreSkill,
  stem,
  tokensFor,
};
