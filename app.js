import { checkAnswer, splitSegments, numbers } from './checker.js';
import { policy, cases } from './cases.js';

const byId = id => document.getElementById(id);
const policyInput = byId('policy-input');
const answerInput = byId('answer-input');
const requiredInput = byId('required-input');
const inspector = byId('inspector');
const labels = {
  SUPPORTED: { text: 'Supported', icon: 'check', className: 'supported' },
  NOT_SUPPORTED: { text: 'No receipt', icon: 'cross', className: 'not-supported' },
  CONTRADICTED: { text: 'Contradicts policy', icon: 'warning', className: 'contradicted' },
};
let result;
let activeIndex = null;
let pinnedIndex = null;
let restoringFocus = false;
let hoverSuspended = false;
let timer;
let claimNodes = [];
let sentenceNodes = new Map();

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  node.classList.add('icon');
  node.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#i-${name}`);
  node.append(use);
  return node;
}

function requiredFacts() {
  return requiredInput.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

function exampleButtons() {
  return document.querySelectorAll('.example-chip');
}

function loadExample(example) {
  clearTimeout(timer);
  activeIndex = null;
  policyInput.value = policy;
  answerInput.value = example.answer;
  requiredInput.value = (example.required || []).join('\n');
  byId('required-details').open = Boolean(example.required?.length);
  byId('policy-details').open = false;
  byId('more-examples').open = false;
  byId('more-example-label').textContent = example.id > 3 ? example.name : 'All examples';
  byId('example-status').textContent = 'Example loaded';
  for (const chip of exampleButtons()) chip.setAttribute('aria-pressed', String(chip.dataset.case === String(example.id)));
  renderCheck();
}

function renderExamples() {
  for (const example of cases) {
    const chip = element('button', 'example-chip', example.name);
    chip.type = 'button';
    chip.dataset.case = example.id;
    chip.setAttribute('aria-pressed', 'false');
    chip.addEventListener('click', () => {
      loadExample(example);
      if (example.id > 3) byId('more-examples').querySelector('summary').focus();
    });
    byId(example.id <= 3 ? 'example-chips' : 'extra-chips').append(chip);
  }
}

function renderScore() {
  const { supported, notSupported, contradicted } = result.summary;
  const total = result.claims.length;
  const needsReview = notSupported + contradicted;
  const summary = byId('score-summary');
  summary.replaceChildren(element('span', 'claim-total', `${total} ${total === 1 ? 'claim' : 'claims'}`));
  for (const [className, name, count] of [['supported', 'supported', supported], ['not-supported', 'no receipt', notSupported], ['contradicted', 'contradicted', contradicted]]) {
    summary.append(element('span', className, `${count} ${name}`));
  }
  const title = !total ? 'Ready when you are.' : !policyInput.value.trim() ? 'Add a policy to check against.' :
    needsReview ? `${needsReview === 1 ? 'One claim needs' : `${needsReview} claims need`} a closer look.` :
    result.missing.length ? 'A required fact is missing.' : 'Every claim has a receipt.';
  byId('review-title').textContent = title;
  const bar = byId('score-bar');
  bar.replaceChildren();
  for (const [className, count] of [['supported', supported], ['not-supported', notSupported], ['contradicted', contradicted]]) {
    const part = element('span', className);
    part.style.width = `${total ? count / total * 100 : 0}%`;
    bar.append(part);
  }
  const grounded = total > 0 && supported === total && !result.missing.length;
  const stamp = byId('grounding-stamp');
  stamp.textContent = !total ? 'AWAITING ANSWER' : grounded ? 'GROUNDED ✓' : 'NOT GROUNDED';
  stamp.className = `grounding-stamp ${!total ? 'muted' : grounded ? 'supported' : 'contradicted'}`;
  byId('answer-count').textContent = `${total} ${total === 1 ? 'claim' : 'claims'}`;
  byId('claims-hint').textContent = total ? 'Select a claim for its receipt' : 'Add your text to get started';
  byId('live-label').textContent = 'Live';
  byId('mobile-review-link').hidden = !total;
  byId('mobile-review-count').textContent = `${total} ${total === 1 ? 'claim' : 'claims'} · ${needsReview} to review`;
}

function renderAnswer() {
  // Keep the shared inspector before replacing the claims that may currently contain it.
  byId('checked-answer').after(inspector);
  inspector.hidden = true;
  const container = byId('checked-answer');
  container.replaceChildren();
  claimNodes = [];
  let cursor = 0;
  result.claims.forEach((claim, index) => {
    container.append(document.createTextNode(answerInput.value.slice(cursor, claim.start)));
    const label = labels[claim.verdict];
    const entry = element('div', 'claim-entry');
    const node = element('span', `claim ${label.className}`);
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-pressed', 'false');
    node.setAttribute('aria-expanded', 'false');
    node.setAttribute('aria-controls', 'inspector');
    const badge = element('span', 'claim-label');
    badge.append(icon(label.icon), document.createTextNode(label.text));
    const meta = element('span', 'claim-meta');
    meta.append(badge, element('span', 'claim-number', `Claim ${index + 1}`));
    const cue = element('span', 'claim-cue', 'View receipt');
    cue.append(icon('chevron'));
    node.append(meta, element('span', 'claim-text', claim.text), cue);
    node.addEventListener('mouseenter', () => {
      if (!hoverSuspended && window.matchMedia('(hover: hover)').matches) selectClaim(index);
    });
    node.addEventListener('focus', () => { if (!restoringFocus) selectClaim(index); });
    node.addEventListener('click', () => selectClaim(index, true));
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectClaim(index, true);
      }
    });
    claimNodes.push(node);
    entry.append(node);
    container.append(entry);
    cursor = claim.end;
  });
  container.append(document.createTextNode(answerInput.value.slice(cursor)));
  if (!result.claims.length) {
    const empty = element('div', 'empty-state');
    empty.append(icon('receipt'), element('h3', '', 'Your answer, with the receipts.'), element('p', '', 'Add a policy and an AI answer on the left. Each claim will appear here with its verdict.'));
    container.append(empty);
  }
}

function renderPolicy() {
  const container = byId('checked-policy');
  container.replaceChildren();
  sentenceNodes = new Map();
  let cursor = 0;
  splitSegments(policyInput.value, { splitClauses: false }).forEach((segment, index) => {
    container.append(document.createTextNode(policyInput.value.slice(cursor, segment.start)));
    const node = element('span', 'policy-sentence', segment.text);
    node.dataset.sentence = index + 1;
    sentenceNodes.set(`${segment.start}:${segment.end}`, node);
    container.append(node);
    cursor = segment.end;
  });
  container.append(document.createTextNode(policyInput.value.slice(cursor)));
  const count = `${sentenceNodes.size} ${sentenceNodes.size === 1 ? 'sentence' : 'sentences'}`;
  byId('policy-sentence-count').textContent = count;
  byId('policy-count').textContent = count;
}

function receiptRow(card, label, text) {
  const row = element('div', 'receipt-row');
  row.append(element('dt', '', label), element('dd', '', text));
  card.append(row);
}

function renderReceipt(claim, index) {
  const receipt = byId('receipt');
  receipt.replaceChildren();
  const header = element('div', 'receipt-header');
  header.append(icon('receipt'), element('h3', '', `RECEIPT ${String(index + 1).padStart(2, '0')}`));
  const close = element('button', 'close-receipt');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close receipt');
  close.append(icon('cross'));
  close.addEventListener('click', closeReceipt);
  header.append(element('span', 'receipt-state', pinnedIndex === null ? 'Preview' : 'Pinned'), close);
  receipt.append(header);
  const fields = element('dl', 'receipt-fields');
  const evidence = claim.evidence;
  const percent = Math.round(claim.score * 100);
  if (claim.verdict === 'NOT_SUPPORTED') {
    const closest = evidence && claim.score > 0 ? `Closest: sentence ${evidence.sentence} (${percent}%).` : 'No related policy sentence.';
    receiptRow(fields, 'Policy', `No receipt found. ${closest}`);
  } else {
    receiptRow(fields, 'Policy', evidence ? `Sentence ${evidence.sentence} — “${evidence.text}”` : 'No policy sentence.');
  }
  const actual = numbers(claim.text);
  const allowed = evidence ? numbers(evidence.text) : [];
  const matches = actual.every(value => allowed.includes(value));
  const numericText = actual.length ? `${matches ? '✓' : '✗'} answer ${actual.join(', ')} · policy ${allowed.join(', ') || 'none'}` : '✓ No numbers to compare';
  receiptRow(fields, 'Match', `${percent}% word coverage`);
  receiptRow(fields, 'Numbers', numericText);
  receiptRow(fields, 'Why', claim.reason);
  receipt.append(fields);
  const full = element('details', 'receipt-more');
  full.append(element('summary', '', 'Full receipt'));
  const extra = element('dl', 'receipt-fields');
  receiptRow(extra, 'Claim', `“${claim.text}”`);
  receiptRow(extra, 'Verdict', labels[claim.verdict].text.toUpperCase());
  full.append(extra);
  receipt.append(full);
}

function selectClaim(index, pin = false) {
  if (!pin && pinnedIndex !== null) return;
  if (pin) pinnedIndex = index;
  activeIndex = index;
  claimNodes.forEach((node, i) => {
    node.classList.toggle('is-active', i === index);
    node.setAttribute('aria-pressed', String(i === pinnedIndex));
    node.setAttribute('aria-expanded', String(i === index));
    node.querySelector('.claim-cue').firstChild.textContent = i === index ? 'Receipt below' : 'View receipt';
  });
  claimNodes[index].after(inspector);
  inspector.hidden = false;
  for (const node of sentenceNodes.values()) node.classList.remove('is-linked', 'is-closest');
  const claim = result.claims[index];
  if (claim.evidence && claim.score > 0) {
    sentenceNodes.get(`${claim.evidence.start}:${claim.evidence.end}`)?.classList.add(claim.verdict === 'NOT_SUPPORTED' ? 'is-closest' : 'is-linked');
  }
  renderReceipt(claim, index);
}

function restoreClaimFocus() {
  restoringFocus = true;
  claimNodes[activeIndex]?.focus();
  restoringFocus = false;
}

function closeReceipt() {
  // Closing changes the layout under the pointer; wait for real movement before previewing again.
  hoverSuspended = true;
  document.addEventListener('pointermove', () => { hoverSuspended = false; }, { once: true });
  restoreClaimFocus();
  pinnedIndex = null;
  activeIndex = null;
  inspector.hidden = true;
  claimNodes.forEach(node => {
    node.classList.remove('is-active');
    node.setAttribute('aria-pressed', 'false');
    node.setAttribute('aria-expanded', 'false');
    node.querySelector('.claim-cue').firstChild.textContent = 'View receipt';
  });
}

function unpin() {
  const focusInReceipt = inspector.contains(document.activeElement);
  pinnedIndex = null;
  if (activeIndex !== null) selectClaim(activeIndex);
  if (focusInReceipt) restoreClaimFocus();
}

function renderMissing() {
  const container = byId('missing-facts');
  container.replaceChildren();
  byId('missing-count').textContent = result.missing.length ? `${result.missing.length} missing` : '';
  for (const fact of result.missing) container.append(element('span', 'missing-chip', `✗ Missing: ${fact}`));
  if (requiredFacts().length && !result.missing.length) container.append(element('p', 'supported', '✓ All required facts are mentioned.'));
}

function renderCheck() {
  const previous = activeIndex;
  pinnedIndex = null;
  activeIndex = null;
  result = checkAnswer(policyInput.value, answerInput.value, { required: requiredFacts() });
  renderScore();
  renderAnswer();
  renderPolicy();
  renderMissing();
  const firstIssue = result.claims.findIndex(claim => claim.verdict !== 'SUPPORTED');
  if (result.claims.length && policyInput.value.trim()) selectClaim(Math.min(previous ?? Math.max(0, firstIssue), result.claims.length - 1));
}

function scheduleCheck() {
  clearTimeout(timer);
  byId('example-status').textContent = 'Your content';
  byId('more-example-label').textContent = 'All examples';
  byId('live-label').textContent = 'Updating';
  for (const chip of exampleButtons()) chip.setAttribute('aria-pressed', 'false');
  timer = setTimeout(renderCheck, 150);
}

function renderEvaluation() {
  const container = byId('case-results');
  container.replaceChildren();
  let regularPasses = 0;
  const regularCount = cases.filter(example => !example.knownFailure).length;
  for (const example of cases) {
    const checked = checkAnswer(policy, example.answer, { required: example.required });
    const got = checked.claims.map(claim => claim.verdict);
    const pass = JSON.stringify(got) === JSON.stringify(example.expected) &&
      (!example.required || JSON.stringify(checked.missing) === JSON.stringify(example.expectedMissing));
    if (pass && !example.knownFailure) regularPasses++;
    const status = pass ? 'PASS' : example.knownFailure ? 'KNOWN FAILURE' : 'FAIL';
    const row = element('tr');
    const nameCell = element('th');
    nameCell.scope = 'row';
    nameCell.append(element('span', 'case-name', `${example.id}. ${example.name}`), element('span', 'case-why', example.why));
    row.append(nameCell);
    for (const [label, text] of [['Expected', example.expected.join(', ')], ['Got', got.join(', ')], ['Result', status]]) {
      const cell = element('td', label === 'Result' ? `case-status ${pass ? 'supported' : example.knownFailure ? 'contradicted' : 'not-supported'}` : '', text);
      cell.dataset.label = label;
      row.append(cell);
    }
    container.append(row);
  }
  byId('evaluation-summary').textContent = `${regularPasses}/${regularCount} regular cases pass, ${cases.filter(example => example.knownFailure).length} known failures documented`;
}

function activateTab(tab) {
  document.querySelector('.intro').hidden = tab.id === 'cases-tab';
  for (const item of document.querySelectorAll('[role="tab"]')) {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
    byId(item.getAttribute('aria-controls')).hidden = !selected;
  }
  if (tab.id === 'cases-tab') renderEvaluation();
}

function bindEvents() {
  for (const input of [policyInput, answerInput, requiredInput]) input.addEventListener('input', scheduleCheck);
  const more = byId('more-examples');
  document.addEventListener('click', event => { if (more.open && !more.contains(event.target)) more.open = false; });
  more.addEventListener('focusout', event => { if (!more.contains(event.relatedTarget)) more.open = false; });
  byId('clear-inputs').addEventListener('click', () => {
    clearTimeout(timer);
    for (const input of [policyInput, answerInput, requiredInput]) input.value = '';
    for (const chip of exampleButtons()) chip.setAttribute('aria-pressed', 'false');
    byId('more-example-label').textContent = 'All examples';
    byId('example-status').textContent = 'Ready for your text';
    byId('required-details').open = false;
    byId('policy-details').open = false;
    activeIndex = null;
    renderCheck();
    policyInput.focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (more.open) {
      more.open = false;
      more.querySelector('summary').focus();
    }
    if (pinnedIndex !== null) unpin();
  });
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
        (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      activateTab(tabs[next]);
      tabs[next].focus();
    });
  });
}

renderExamples();
bindEvents();
loadExample(cases.find(example => example.id === 3));
