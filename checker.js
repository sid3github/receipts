export const THRESHOLD = 0.5;
const STOPWORDS = new Set(`a an the i you your we our they their them it its this that
  these those customer customers most just yes also to from in on at of for with
  within after before over under than and or but otherwise can may must be been
  being is are was were do does did have has had will would should could shall
  not no never cannot without`.split(/\s+/));

// Preserve highlight spans, and keep reference conditions together while allowing finer answer claims.
export function splitSegments(text, { splitClauses = true } = {}) {
  const protectedDots = new Set();
  for (const match of text.matchAll(/\b(?:e\.g\.|i\.e\.|Mr\.|Mrs\.|Ms\.|Dr\.|vs\.)/gi)) {
    for (let i = 0; i < match[0].length; i++) {
      if (match[0][i] === '.') protectedDots.add(match.index + i);
    }
  }
  const segments = [];
  let start = 0;
  const add = end => {
    const raw = text.slice(start, end);
    const prefix = raw.match(/^\s*(?:(?:[-*•]|\d+[.)])\s+)?/)[0].length;
    const trimmedEnd = end - (raw.match(/\s*$/)[0].length);
    if (start + prefix < trimmedEnd) {
      segments.push({ text: text.slice(start + prefix, trimmedEnd), start: start + prefix, end: trimmedEnd });
    }
  };
  const boundaries = splitClauses ? /,\s+(?:and|but)\s+|[.!?;]|\r?\n/gi : /[.!?]|\r?\n/g;
  for (const match of text.matchAll(boundaries)) {
    const i = match.index;
    if (i < start) continue;
    if (match[0] === '.' && (protectedDots.has(i) ||
      (/\d/.test(text[i - 1] || '') && /\d/.test(text[i + 1] || '')) ||
      (/^\s*\d+$/.test(text.slice(start, i)) && /\s/.test(text[i + 1] || '')))) continue;
    const punctuation = /^[.!?;]$/.test(match[0]);
    let end = i + (punctuation ? 1 : 0);
    if (punctuation) end += text.slice(end).match(/^[.!?]*["'”’)\]]*/)[0].length;
    add(end);
    start = punctuation ? end : i + match[0].length;
  }
  add(text.length);
  return segments;
}

// Expand contractions before either scoring or checking polarity, keeping both paths consistent.
export function normalize(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'")
    .replace(/\bcan't\b/g, 'cannot').replace(/\bwon't\b/g, 'will not')
    .replace(/\bshan't\b/g, 'shall not').replace(/\b(\w+)n't\b/g, '$1 not')
    .replace(/\b(\w+)'ll\b/g, '$1 will').replace(/\b(\w+)'re\b/g, '$1 are')
    .replace(/\bi'm\b/g, 'i am').replace(/\s+/g, ' ').trim();
}

// Light stemming allows common inflections to match; stopwords affect scoring, never evidence text.
export function tokens(text) {
  return [...new Set((normalize(text).match(/[a-z]+/g) || [])
    .filter(word => !STOPWORDS.has(word))
    .map(word => word.replace(/(?:ing|ed)$/, word.length > 5 ? '' : '$&')
      .replace(/s$/, /(?:ss|us|is)$/.test(word) || word.length < 4 ? '$&' : '')))];
}

// Compare numeric values independently of word scoring, including range endpoints and grouped money.
export function numbers(text) {
  return [...new Set((normalize(text).match(/(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/g) || [])
    .map(value => Number(value.replace(/,/g, ''))))];
}

// Keep negators out of similarity scores but retain them as a separate contradiction signal.
export function hasNegation(text) {
  return /\b(?:no|not|never|cannot|without)\b/.test(normalize(text));
}

// Claim coverage penalizes unsupported additions while rare policy terms outweigh generic words.
export function scoreLine(claimWords, lineWords, weights, unseenWeight) {
  let total = 0;
  let matched = 0;
  for (const word of claimWords) {
    const weight = weights.get(word) ?? unseenWeight;
    total += weight;
    if (lineWords.includes(word)) matched += weight;
  }
  return total ? matched / total : 0;
}

// Only sufficiently relevant evidence can establish support or expose a numeric/polarity mismatch.
export function verdictFor(claim, line, score) {
  if (!line || score < THRESHOLD) {
    return { verdict: 'NOT_SUPPORTED', reason: 'No policy sentence establishes this claim (coverage below threshold).' };
  }
  const actual = numbers(claim);
  const allowed = numbers(line.text);
  if (actual.length && !allowed.length) {
    return { verdict: 'NOT_SUPPORTED', reason: 'Policy gives no number for this' };
  }
  if (actual.some(value => !allowed.includes(value))) {
    return { verdict: 'CONTRADICTED', reason: `Answer says ${actual.join(', ')}; policy says ${allowed.join(', ') || 'no matching number'}.` };
  }
  if (hasNegation(claim) !== hasNegation(line.text)) {
    return { verdict: 'CONTRADICTED', reason: 'Answer and policy have different negation.' };
  }
  return { verdict: 'SUPPORTED', reason: 'Policy word coverage meets the threshold; numbers and negation agree.' };
}

// Compare the same lexical fact before abstaining, so a general rule does not erase a specific exception.
function conflicts(best, line) {
  if (best.words.slice().sort().join(' ') !== line.words.slice().sort().join(' ')) return false;
  return hasNegation(best.text) !== hasNegation(line.text) ||
    numbers(best.text).sort((a, b) => a - b).join(',') !== numbers(line.text).sort((a, b) => a - b).join(',');
}

// Share one deterministic pipeline across callers and keep required-fact coverage separate from truth.
export function checkAnswer(reference, answer, { required = [] } = {}) {
  const sentences = splitSegments(reference, { splitClauses: false })
    .map((segment, i) => ({ ...segment, sentence: i + 1, words: tokens(segment.text) }));
  const weights = new Map();
  for (const line of sentences) {
    for (const word of line.words) weights.set(word, (weights.get(word) || 0) + 1);
  }
  for (const [word, count] of weights) weights.set(word, 1 + Math.log((sentences.length + 1) / (count + 1)));
  const unseenWeight = 1 + Math.log(sentences.length + 1);
  const claims = splitSegments(answer).map(segment => {
    const words = tokens(segment.text);
    let best = null;
    let score = 0;
    for (const line of sentences) {
      const candidate = scoreLine(words, line.words, weights, unseenWeight);
      if (!best || candidate > score) { best = line; score = candidate; }
    }
    let result = verdictFor(segment.text, best, score);
    if (score >= THRESHOLD && sentences.some(line => conflicts(best, line))) {
      result = { verdict: 'NOT_SUPPORTED', reason: 'Reference contains conflicting versions of this fact; unsure.' };
    }
    const evidence = best ? { sentence: best.sentence, start: best.start, end: best.end, text: best.text } : null;
    return { ...segment, ...result, score, evidence };
  });
  const missing = required.filter(fact => !claims.some(claim =>
    scoreLine(tokens(fact), tokens(claim.text), weights, unseenWeight) >= THRESHOLD));
  const summary = { supported: 0, notSupported: 0, contradicted: 0 };
  const keys = { SUPPORTED: 'supported', NOT_SUPPORTED: 'notSupported', CONTRADICTED: 'contradicted' };
  for (const claim of claims) summary[keys[claim.verdict]]++;
  return { claims, missing, summary };
}
