export const BASE_STOPWORDS = new Set([
  // English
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
  "yourselves",
  // French
  "au", "aux", "avec", "ce", "ces", "cette", "chez", "comme", "dans", "de", "des", "du",
  "elle", "elles", "en", "entre", "est", "et", "eux", "fait", "faire", "fais", "font",
  "il", "ils", "je", "la", "le", "les", "leur", "leurs", "lui", "ma", "mais", "me", "mes",
  "moi", "mon", "ne", "nos", "notre", "nous", "on", "ou", "par", "pas", "pendant", "pour",
  "pres", "puis", "que", "quel", "quelle", "qui", "sa", "sans", "se", "ses", "son", "sont",
  "sous", "sur", "ta", "te", "tes", "toi", "ton", "tous", "tout", "toute", "toutes", "tu",
  "un", "une", "vers", "vous", "y", "a", "aie", "as", "avait", "avoir", "c", "d", "j", "l",
  "m", "n", "s", "t", "qu", "s'il", "dans",
  // Arabic (unvocalized, after normalization)
  "في", "من", "على", "الى", "الي", "عن", "مع", "هذا", "هذه", "ذلك", "تلك", "التي", "الذي",
  "الذين", "ما", "لا", "لم", "لن", "ان", "انه", "انها", "كان", "كانت", "يكون", "و", "او",
  "ثم", "لكن", "بل", "حتى", "قد", "كل", "بعض", "اي", "هو", "هي", "هم", "هن", "انا", "نحن",
  "انت", "انتم", "كما", "عند", "بعد", "قبل", "بين", "تحت", "فوق", "حول", "خلال", "ضد",
  "نحو", "دون", "عبر", "لدى", "اذ", "اذا", "لان", "لكي", "كي", "مما", "فيما", "هناك",
  "هنا", "ال", "يا", "ايها", "من فضلك", "فضلك",
]);

/**
 * Map normalized Arabic/French terms to English concepts used by the router,
 * retrieval, and context ranker. This is a small, explicit bridge, not a
 * translation model; unknown terms keep their original normalized spelling.
 */
export const CONCEPT_ALIASES = new Map(Object.entries({
  // Arabic: routing, engineering, and review concepts
  "مراجعه": ["review"], "راجع": ["review"], "راجعي": ["review"], "راجعوا": ["review"],
  "تدقيق": ["audit", "review"], "فحص": ["audit", "review"], "يفحص": ["audit"],
  "امن": ["security"], "امان": ["security"], "امني": ["security"], "امنيه": ["security"],
  "ثغره": ["vulnerability"], "ثغرات": ["vulnerability"], "ثغر": ["vulnerability"],
  "حمايه": ["security"], "هجوم": ["security"], "اختراق": ["security"], "تشفير": ["security"],
  "اختبار": ["test"], "اختبارات": ["test"], "تست": ["test"], "تحقق": ["test"], "تغطيه": ["test"],
  "تنفيذ": ["implement"], "نفذ": ["implement"], "بناء": ["implement"], "انشاء": ["implement"],
  "انشي": ["implement", "create"], "انشئ": ["implement", "create"], "اضافه": ["implement", "add"],
  "اضافه": ["implement", "add"], "اضف": ["implement", "add"], "تطوير": ["implement", "develop"],
  "تعديل": ["implement", "modify"], "كتابه": ["implement", "write"], "برمجه": ["implement", "code"],
  "اصلاح": ["debug", "fix"], "اصلح": ["debug", "fix"],
  "تصحيح": ["debug"], "خطا": ["debug", "error"], "اخطاء": ["debug", "error"],
  "خلل": ["debug"], "عطل": ["debug"], "تعطل": ["debug"], "اخفاق": ["debug"], "فشل": ["debug"],
  "تصميم": ["design"], "واجهه": ["design", "ui"], "تجربه": ["design", "ux"],
  "تنسيق": ["design"], "شكل": ["design"], "هويه": ["design"], "الوان": ["design"],
  "حركه": ["motion"], "انيميشن": ["animation", "motion"], "انتقال": ["transition", "motion"],
  "تفاعل": ["interaction", "motion"], "اهتزاز": ["motion"], "تذبذب": ["motion"],
  "كتابه": ["copywriting", "write"], "نص": ["copywriting", "text"], "عنوان": ["copywriting"],
  "رساله": ["copywriting", "message"], "محتوى": ["copywriting", "content"],
  "بحث": ["research", "search"], "دراسه": ["research"], "مقارنه": ["research", "compare"],
  "استكشاف": ["explore", "research"], "تحقيق": ["research"],
  "ترحيل": ["migrate"], "هجره": ["migrate"], "نقل": ["migrate"], "تحويل": ["migrate"],
  "اعاده": ["migrate"], "ترجمه": ["migrate"],
  "اداء": ["performance"], "سرعه": ["performance"], "بطء": ["slow", "performance"],
  "تباطؤ": ["slow", "performance"], "ذاكره": ["performance", "memory"], "تحسين": ["performance", "optimize"],
  "قياس": ["performance", "measure"], "معماريه": ["architecture"], "هيكله": ["architecture", "structure"],
  "وحدات": ["architecture", "modules"], "واجهات": ["architecture", "interface"], "طبقات": ["architecture", "layers"],
  "اصدار": ["release"], "نشر": ["release", "deploy"], "نسخه": ["release"], "ترقيه": ["release", "upgrade"],
  "تشغيل": ["ops", "operate"], "مراقبه": ["ops", "monitor"], "سجلات": ["ops", "logging"],
  "مقاييس": ["ops", "metrics"], "تكوين": ["ops", "configure", "setup"],
  "اعداد": ["setup", "configure"], "تهيئه": ["setup", "configure"], "تثبيت": ["setup", "install"],
  "تركيب": ["setup", "install"], "خطه": ["plan"], "تخطيط": ["plan"], "استراتيجيه": ["plan", "strategy"],
  "مواصفه": ["spec"], "متطلبات": ["requirements", "spec"], "مقترح": ["proposal", "spec"],
  "استبيان": ["questionnaire", "spec"], "تعليم": ["teach"], "شرح": ["teach", "explain"],
  "تعلم": ["learn", "teach"], "درس": ["teach"], "نموذج": ["prototype", "model"], "اولي": ["prototype"],
  "فرز": ["triage"], "تصنيف": ["triage", "classify"], "قضايا": ["triage", "issues"],
  "مشكلات": ["triage", "issues"], "توجيه": ["route"], "اختيار": ["route", "select"],
  "مهاره": ["skill"], "مهارات": ["skill"], "مهار": ["skill"], "تسليم": ["handoff"],
  "متابعه": ["handoff"], "استخلاص": ["retro"], "اكتشاف": ["discover"], "اكتشف": ["discover"],
  "مكتبه": ["library", "crate"], "حزمه": ["package", "crate"], "قاعده": ["database"], "بيانات": ["data"],
  "شبكه": ["network"], "رسائل": ["messages"], "طلبات": ["requests"], "خادم": ["server"],
  "عميل": ["client"], "واجهه برمجيه": ["api"], "سطر": ["cli"], "الأوامر": ["cli"],
  "كود": ["code"], "ملف": ["file"], "ملفات": ["files"], "تطبيق": ["app", "application"],
  "مشروع": ["project"], "مهمه": ["task"], "مهمه": ["task"], "خطا شائع": ["bug"],
  "ثغره امنيه": ["vulnerability", "security"], "مراجعه امنيه": ["review", "security"],
  "تدقيقا": ["audit", "review"], "تدقيقا امنيا": ["security audit", "security review"],
  "امنيا": ["security"], "امكانيه": ["accessibility"], "وصول": ["accessibility", "access"],
  "امكانيه الوصول": ["accessibility"], "لوحه": ["dashboard"], "لوحه التحكم": ["dashboard"],
  "تسويق": ["copywriting", "marketing"], "تسويقي": ["copywriting", "marketing"],
  "تسويقيه": ["copywriting", "marketing"], "نسخ": ["copywriting", "copy"], "نسخا": ["copywriting", "copy"],
  "صفحه الاسعار": ["pricing page"], "اسعار": ["pricing", "price"],
  "جمود": ["deadlock"], "متزامن": ["async"], "ما اسم": ["animation term", "what is it called", "name this effect"],
  "تاثير": ["effect"], "ارتدادي": ["bouncy", "bounce", "spring"], "نافذه": ["popover", "dialog", "modal"],
  "منبثقه": ["popover", "dialog", "modal"], "دقق": ["review", "audit"],
  "مراجعه الكود": ["code review", "review"], "طلب السحب": ["pull request", "pr review"],
  "طلب سحب": ["pull request", "pr review"],

  // French (accent-stripped): routing and engineering concepts
  "revue": ["review"], "revues": ["review"], "relire": ["review"], "relis": ["review"],
  "revise": ["review"], "reviser": ["review"], "revision": ["review"], "audite": ["audit", "review"],
  "verifier": ["review", "verify"], "verification": ["review", "verify"], "examiner": ["review", "audit"],
  "controle": ["review", "audit"], "audit": ["audit", "review"], "auditer": ["audit"],
  "securite": ["security"], "securiser": ["security"], "securise": ["security"],
  "accessibilite": ["accessibility"], "tableau de bord": ["dashboard"],
  "vulnerabilite": ["vulnerability"], "vulnerabilites": ["vulnerability"], "faille": ["vulnerability"],
  "menace": ["security", "threat"], "protection": ["security"], "chiffrement": ["security"],
  "test": ["test"], "tests": ["test"], "tester": ["test"], "couverture": ["test"], "assertion": ["test"],
  "implementer": ["implement"], "implementation": ["implement"], "construire": ["implement"],
  "creer": ["implement", "create"], "cree": ["implement", "create"], "ajouter": ["implement", "add"],
  "developper": ["implement", "develop"], "modifier": ["implement", "modify"], "coder": ["implement", "code"],
  "corriger": ["debug", "fix"], "reparer": ["debug", "fix"], "deboguer": ["debug"],
  "bug": ["debug"], "erreur": ["debug", "error"], "erreurs": ["debug", "error"], "panne": ["debug"],
  "crash": ["debug"], "regression": ["debug"], "bloquer": ["debug"], "echec": ["debug"],
  "bloque": ["deadlock", "block"], "se bloque": ["deadlock", "stuck"], "asynchrone": ["async"],
  "conception": ["design"], "design": ["design"], "interface": ["design", "interface"],
  "style": ["design"], "theme": ["design"], "responsive": ["design"], "typographie": ["design"],
  "maquette": ["design", "prototype"], "animation": ["animation", "motion"], "animer": ["animation", "motion"],
  "mouvement": ["motion"], "transition": ["transition", "motion"], "geste": ["gesture", "motion"],
  "interaction": ["interaction", "motion"], "defilement": ["motion"], "survol": ["motion"],
  "redaction": ["copywriting"], "texte": ["copywriting", "text"], "titre": ["copywriting"],
  "microcopie": ["copywriting"], "message": ["copywriting", "message"], "contenu": ["copywriting", "content"],
  "recherche": ["research"], "rechercher": ["research"], "etudier": ["research"],
  "comparer": ["research", "compare"], "exploration": ["explore", "research"],
  "migrer": ["migrate"], "migration": ["migrate"], "porter": ["migrate"], "convertir": ["migrate"],
  "reecrire": ["migrate"], "performance": ["performance"], "performances": ["performance"],
  "lent": ["slow", "performance"], "lente": ["slow", "performance"], "latence": ["performance"],
  "debit": ["performance"], "memoire": ["performance", "memory"], "optimiser": ["performance", "optimize"],
  "profilage": ["performance"], "benchmark": ["performance"], "architecture": ["architecture"],
  "module": ["architecture", "modules"], "modules": ["architecture", "modules"],
  "interfaces": ["architecture", "interface"], "couche": ["architecture", "layers"], "couches": ["architecture", "layers"],
  "version": ["release"], "publier": ["release", "publish"], "publication": ["release"],
  "changement": ["release"], "majeur": ["release"], "semver": ["release"],
  "deploiement": ["ops", "deploy"], "deployer": ["ops", "deploy"], "observabilite": ["ops"],
  "telemetrie": ["ops"], "journalisation": ["ops", "logging"], "metriques": ["ops", "metrics"],
  "surveillance": ["ops", "monitor"], "provisionner": ["ops"], "configuration": ["setup", "configure"],
  "configurer": ["setup", "configure"], "installer": ["setup", "install"],
  "installation": ["setup", "install"], "initialiser": ["setup"], "amorcer": ["setup", "bootstrap"],
  "documentation": ["docs"], "documenter": ["docs"], "readme": ["docs"], "glossaire": ["docs"],
  "commentaire": ["docs"], "plan": ["plan"], "planifier": ["plan"], "planification": ["plan"],
  "feuille": ["plan"], "strategie": ["plan", "strategy"], "approche": ["plan"],
  "specification": ["spec"], "specifications": ["spec"], "exigences": ["requirements", "spec"],
  "proposition": ["proposal", "spec"], "questionnaire": ["questionnaire", "spec"],
  "enseigner": ["teach"], "expliquer": ["teach", "explain"], "apprendre": ["learn", "teach"],
  "tutoriel": ["teach"], "prototype": ["prototype"], "essai": ["prototype"],
  "triage": ["triage"], "trier": ["triage"], "classer": ["triage"], "problemes": ["triage", "issues"],
  "routage": ["route"], "router": ["route"], "selection": ["route", "select"],
  "competence": ["skill"], "competences": ["skill"], "passation": ["handoff"], "relais": ["handoff"],
  "retrospective": ["retro"], "decouvrir": ["discover"], "decouverte": ["discover"],
  "bibliotheque": ["library", "crate"], "bibliotheques": ["library", "crate"], "paquet": ["package", "crate"],
  "base de donnees": ["database"], "bases de donnees": ["database"],
  "reseau": ["network"], "reseau": ["network"], "requetes": ["requests"],
  "serveur": ["server"], "client": ["client"], "code": ["code"], "fichier": ["file"],
  "fichiers": ["files"], "application": ["app", "application"], "projet": ["project"],
  "tache": ["task"], "taches": ["task"], "securite des applications": ["security"],
  "revue de securite": ["review", "security"],

  // Technical names and mixed-language variants
  "رياكت": ["react"], "روست": ["rust"], "رست": ["rust"], "جافا": ["java"], "سويفت": ["swift"],
  "بايثون": ["python"], "فلاتر": ["flutter"], "موبايل": ["mobile"], "جوال": ["mobile"],
  "هاتف": ["mobile"], "ويب": ["web"], "موقع": ["web", "website"], "تطبيق ويب": ["web"],
  "قاعده بيانات": ["database"], "قواعد بيانات": ["database"], "شبكه": ["network"],
  "reseau": ["network"], "telephone": ["mobile"], "mobile": ["mobile"], "web": ["web"],
  "site": ["web", "website"], "site web": ["web"], "application web": ["web"],
  "ligne de commande": ["cli"], "terminal": ["cli"], "systeme": ["system"],
  "systeme": ["system"], "intelligence artificielle": ["ai"], "ia": ["ai"],
  "skill": ["skill"], "skills": ["skill"], "agent": ["agent"], "agents": ["agent"], "pr": ["pull request"],
  "memoire": ["memory"], "context": ["context"], "contexte": ["context"],
  "gouvernance": ["governance"], "harnais": ["harness"], "installateur": ["installer"],
  "securité": ["security"], "sécurite": ["security"], "sécurité": ["security"],
  "donnees": ["data"], "données": ["data"], "utilisateur": ["user"], "utilisateurs": ["user"],
  // Additional Arabic and French task phrases
  "ابحث": ["discover"], "ابحث عن": ["discover"], "ابحث عن أفضل": ["discover"],
  "افضل": ["best"], "صمم": ["design"], "تصمم": ["design"], "صفحه": ["page"], "صفحة": ["page"],
  "هبوط": ["landing", "page"], "صفحه هبوط": ["landing page", "web", "frontend"],
  "صفحة هبوط": ["landing page", "web", "frontend"], "اكتب": ["write"], "اختبر": ["test"],
  "trouve": ["discover"], "trouver": ["discover"], "cherche": ["research", "discover"],
  "chercher": ["research"], "concois": ["design"], "concevoir": ["design"], "page": ["page"],
  "destination": ["destination"], "page de destination": ["landing page", "web", "frontend"],
  "page d atterrissage": ["landing page", "web", "frontend"], "site web": ["web", "website"],
  "comment s appelle": ["animation term", "what is it called", "name this effect"],
  "comment appelle t on": ["animation term", "what is it called", "name this effect"],
  "application web": ["web", "frontend"], "ligne de commande": ["cli"], "base de donnees": ["database"],
  "bases de donnees": ["database"], "revue de securite": ["review", "security"],
  "مراجعه امنيه": ["review", "security"], "واجهه برمجيه": ["api"], "قاعده بيانات": ["database"],
  "قواعد بيانات": ["database"], "سطر الاوامر": ["cli"], "سطر الأوامر": ["cli"],
}));

function normalizedLetterText(text) {
  return String(text)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/\u0640/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه");
}

const FRENCH_TRIGGER_WORDS = new Set([
  "revue", "revoir", "relire", "relecture", "securite", "securiser", "vulnerabilite", "vulnerabilites",
  "faille", "failles", "chiffrement", "deboguer", "deploiement", "bibliotheque", "bibliotheques",
  "reseau", "donnees", "utilisateur", "utilisateurs", "gouvernance", "harnais", "installateur",
  "passation", "decouvrir", "decouverte", "recherche", "rechercher", "etudier", "comparer", "migrer",
  "reecrire", "optimiser", "profilage", "journalisation", "configurer", "initialiser", "amorcer",
  "documenter", "glossaire", "planifier", "enseigner", "expliquer", "apprendre", "tutoriel", "trier",
  "classer", "problemes", "routage", "commentaire", "titre", "texte", "contenu", "taches", "fichiers",
  "projet", "travail", "langue", "francais", "modele", "maquette", "mouvement", "defilement", "survol",
  "microcopie", "typographie", "mise", "couleur", "couleurs",
]);

const FRENCH_DETECTION_WORDS = new Set([
  "le", "la", "les", "un", "une", "des", "du", "de", "et", "pour", "avec", "sans", "dans", "que",
  "qui", "au", "aux", "ne", "pas", "comme", "aussi", "encore", "deja", "donc", "chez", "vers",
  "sous", "cette", "ces", "ils", "elles", "nous", "vous", "leur", "leurs", "mon", "ma", "ton", "ta",
  "tes", "notre", "votre", "fais", "fait", "faire", "sont", "etre", "avoir", "tres", "toute",
  "toutes", "bien", "merci", "bonjour", "salut", "chaque", "autre", "autres", "selon", "alors",
  "ainsi", "jamais", "toujours", "oui", "non", "meme", "memes", "rien", "plus", "moins",
]);

function detectAliasLanguage(normalized) {
  const tokens = normalized ? normalized.split(" ") : [];
  if (tokens.some((token) => /[\p{Script=Arabic}]/u.test(token))) return "ar";
  if (tokens.some((token) => FRENCH_TRIGGER_WORDS.has(token))) return "fr";
  if (tokens.filter((token) => FRENCH_DETECTION_WORDS.has(token)).length >= 2) return "fr";
  return "none";
}

function isArabicToken(value) {
  return /[\p{Script=Arabic}]/u.test(value);
}

export function stem(word) {
  let value = normalizedLetterText(word);
  if (value.length > 4 && value.endsWith("ies")) return `${value.slice(0, -3)}y`;
  if (isArabicToken(value)) {
    value = value.replace(/^(?:وال|فال|بال|كال|لل|ال)/u, "");
    value = value.replace(/ات$/u, "");
    return value;
  }
  if (value.length > 3 && value.endsWith("s") && !value.endsWith("ss")) return value.slice(0, -1);
  return value;
}

export function aliasesForToken(token) {
  const normalized = normalizedLetterText(token);
  const keys = new Set([normalized, stem(normalized)]);
  if (isArabicToken(normalized) && normalized.length > 4) {
    // Arabic case endings and tāʾ marbūṭa often survive normalization as a
    // trailing alif or hāʾ. Try the light-stemmed form as an additional lookup
    // key so inflected words share the same explicit concept mapping.
    for (const suffix of ["ا", "ه"]) {
      if (!normalized.endsWith(suffix)) continue;
      const trimmed = normalized.slice(0, -1);
      if (trimmed.length < 3) continue;
      keys.add(trimmed);
      keys.add(stem(trimmed));
    }
    if (normalized.startsWith("لل") && normalized.length > 3) {
      // "للوحة" can be the preposition lām plus a noun that already starts
      // with lām; stripping both lāms (as stem() does) loses the root.
      keys.add(normalized.slice(1));
    }
  }
  const aliases = new Set();
  for (const key of keys) {
    for (const alias of CONCEPT_ALIASES.get(key) ?? []) {
      aliases.add(stem(alias));
    }
  }
  return [...aliases];
}

export function normalizeText(text) {
  return normalizedLetterText(text)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function phraseAliasesForText(normalized) {
  const aliases = new Set();
  for (const [key, values] of CONCEPT_ALIASES) {
    if (!key.includes(" ")) continue;
    if (` ${normalized} `.includes(` ${key} `)) {
      for (const alias of values) aliases.add(stem(alias));
    }
  }
  return aliases;
}

export function tokensFor(text, options = {}) {
  const stopwords = options.stopwords ?? BASE_STOPWORDS;
  const minLength = options.minLength ?? 2;
  const expandAliases = options.expandAliases !== false;
  const normalized = normalizeText(text);
  const language = expandAliases ? detectAliasLanguage(normalized) : "none";
  const tokens = [];
  for (const token of normalized.split(" ")) {
    if (!token || token.length < minLength || stopwords.has(token)) continue;
    tokens.push(stem(token));
    if (language === "none") continue;
    for (const alias of aliasesForToken(token)) {
      for (const part of alias.split(" ")) {
        if (part.length >= minLength && !stopwords.has(part)) tokens.push(part);
      }
    }
  }
  if (language !== "none") {
    for (const alias of phraseAliasesForText(normalized)) {
      for (const part of alias.split(" ")) {
        if (part.length >= minLength && !stopwords.has(part)) tokens.push(part);
      }
    }
  }
  return tokens;
}

/**
 * A normalized text plus the English concept aliases for its tokens. The
 * router uses this for rule and skill-name matching so an Arabic or French
 * brief can trigger the same rules as its English concept terms.
 */
export function conceptText(text) {
  const normalized = normalizeText(text);
  if (!normalized) return "";
  if (detectAliasLanguage(normalized) === "none") return normalized;
  const aliases = new Set();
  for (const token of normalized.split(" ")) {
    for (const alias of aliasesForToken(token)) aliases.add(alias);
  }
  for (const alias of phraseAliasesForText(normalized)) aliases.add(alias);
  return [normalized, [...aliases].join(" ")].filter(Boolean).join(" ").trim();
}

export function tokenSet(text, options = {}) {
  return new Set(tokensFor(text, options).map(stem));
}
