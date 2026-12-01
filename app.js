import { checkAnswer, splitSegments, numbers } from './checker.js';
import { policy, cases } from './cases.js';

const byId = id => document.getElementById(id);
const policyInput = byId('policy-input');
const answerInput = byId('answer-input');
const requiredInput = byId('required-input');
const labels = {
  SUPPORTED: { text: '✓ Supported', className: 'supported' },
  NOT_SUPPORTED: { text: '✗ No receipt', className: 'not-supported' },
  CONTRADICTED: { text: '⚠ Contradicts policy', className: 'contradicted' },
};
let result;
let activeIndex = null;
let pinnedIndex = null;
let timer;
let claimNodes = [];
let sentenceNodes = new Map();

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function requiredFacts() {
  return requiredInput.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

function loadExample(example) {
  clearTimeout(timer);
  policyInput.value = policy;
  answerInput.value = example.answer;
  requiredInput.value = (example.required || []).join('\n');
  byId('required-details').open = Boolean(example.required?.length);
  for (const chip of byId('example-chips').children) {
    chip.setAttribute('aria-pressed', String(chip.dataset.case === String(example.id)));
  }
  renderCheck();
}

function renderExamples() {
  for (const example of cases) {
    const chip = element('button', 'example-chip', example.name);
    chip.type = 'button';
    chip.dataset.case = example.id;
    chip.setAttribute('aria-pressed', 'false');
    chip.addEventListener('click', () => loadExample(example));
    byId('example-chips').append(chip);
  }
}

function renderScore() {
  const { supported, notSupported, contradicted } = result.summary;
  const total = result.claims.length;
  byId('score-summary').textContent = `${total} ${total === 1 ? 'claim' : 'claims'} · ${supported} supported · ${notSupported} not supported · ${contradicted} contradicted`;
  const bar = byId('score-bar');
  bar.replaceChildren();
  for (const [className, count] of [['supported', supported], ['not-supported', notSupported], ['contradicted', contradicted]]) {
    const part = element('span', className);
    part.style.width = `${total ? count / total * 100 : 0}%`;
    bar.append(part);
  }
  const grounded = total > 0 && supported === total && result.missing.length === 0;
  const stamp = byId('grounding-stamp');
  stamp.textContent = grounded ? 'GROUNDED ✓' : 'NOT GROUNDED';
  stamp.className = `grounding-stamp ${grounded ? 'supported' : 'not-supported'}`;
}

function renderAnswer() {
  const container = byId('checked-answer');
  container.replaceChildren();
  claimNodes = [];
  let cursor = 0;
  result.claims.forEach((claim, index) => {
    container.append(document.createTextNode(answerInput.value.slice(cursor, claim.start)));
    const label = labels[claim.verdict];
    const node = element('span', `claim ${label.className}`);
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-pressed', 'false');
    node.setAttribute('aria-controls', 'receipt');
    node.append(element('span', 'claim-label', label.text), element('span', 'claim-text', claim.text));
    node.addEventListener('mouseenter', () => selectClaim(index));
    node.addEventListener('focus', () => selectClaim(index));
    node.addEventListener('click', () => selectClaim(index, true));
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectClaim(index, true);
      }
    });
    claimNodes.push(node);
    container.append(node);
    cursor = claim.end;
  });
  container.append(document.createTextNode(answerInput.value.slice(cursor)));
  if (!result.claims.length) container.append(element('p', 'empty-state', 'Add an AI answer above to see its claims here.'));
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
  if (!sentenceNodes.size) container.append(element('p', 'empty-state', 'Add a policy above to give claims something to match.'));
}

function receiptRow(card, label, text) {
  const row = element('div', 'receipt-row');
  row.append(element('dt', '', label), element('dd', '', text));
  card.append(row);
}

function renderReceipt(claim) {
  const receipt = byId('receipt');
  receipt.replaceChildren();
  if (!claim) {
    receipt.append(element('p', 'receipt-empty', 'Select a claim to inspect its receipt.'));
    return;
  }
  const header = element('div', 'receipt-header');
  header.append(element('h4', '', 'RECEIPT'), element('span', 'receipt-state', pinnedIndex === null ? 'Preview' : 'Pinned'));
  receipt.append(header);
  if (pinnedIndex !== null) {
    const unpinButton = element('button', 'unpin-button', 'Unpin receipt');
    unpinButton.type = 'button';
    unpinButton.addEventListener('click', () => unpin(true));
    receipt.append(unpinButton);
  }
  const fields = element('dl', 'receipt-fields');
  receiptRow(fields, 'Claim:', `“${claim.text}”`);
  const evidence = claim.evidence;
  if (claim.verdict === 'NOT_SUPPORTED') {
    const closest = evidence && claim.score > 0 ? `Closest: sentence ${evidence.sentence} (${Math.round(claim.score * 100)}%).` : 'No related policy sentence.';
    receiptRow(fields, 'Policy:', `No receipt found. ${closest}`);
  } else {
    receiptRow(fields, 'Policy:', evidence ? `sentence ${evidence.sentence} — “${evidence.text}”` : 'No policy sentence.');
  }
  receiptRow(fields, 'Match:', `${Math.round(claim.score * 100)}%`);
  const actual = numbers(claim.text);
  const allowed = evidence ? numbers(evidence.text) : [];
  const matches = actual.every(value => allowed.includes(value));
  const numericText = actual.length ? `${matches ? '✓' : '✗'} (answer ${actual.join(', ')} · policy ${allowed.join(', ') || 'none'})` : '✓ No numbers in this claim';
  receiptRow(fields, 'Numbers:', numericText);
  receiptRow(fields, 'Verdict:', labels[claim.verdict].text.toUpperCase());
  receiptRow(fields, 'Why:', claim.reason);
  receipt.append(fields, element('p', 'receipt-end', pinnedIndex === null ? 'Enter on a claim to pin this receipt.' : 'Pinned. Press Esc to release.'));
}

function selectClaim(index, pin = false) {
  if (!pin && pinnedIndex !== null) return;
  if (pin) pinnedIndex = index;
  activeIndex = index;
  claimNodes.forEach((node, i) => {
    node.classList.toggle('is-active', i === index);
    node.setAttribute('aria-pressed', String(i === pinnedIndex));
  });
  for (const node of sentenceNodes.values()) node.classList.remove('is-linked', 'is-closest');
  const claim = result.claims[index];
  if (claim?.evidence && claim.score > 0) {
    const node = sentenceNodes.get(`${claim.evidence.start}:${claim.evidence.end}`);
    node?.classList.add(claim.verdict === 'NOT_SUPPORTED' ? 'is-closest' : 'is-linked');
  }
  renderReceipt(claim);
}

function unpin(restoreFocus = false) {
  pinnedIndex = null;
  if (activeIndex !== null) selectClaim(activeIndex);
  if (restoreFocus) claimNodes[activeIndex]?.focus();
}

function renderMissing() {
  const container = byId('missing-facts');
  container.replaceChildren();
  for (const fact of result.missing) container.append(element('span', 'missing-chip', `✗ Missing: ${fact}`));
  if (requiredFacts().length && !result.missing.length) container.append(element('p', 'supported', '✓ All required facts are mentioned.'));
}

function renderCheck() {
  pinnedIndex = null;
  activeIndex = null;
  result = checkAnswer(policyInput.value, answerInput.value, { required: requiredFacts() });
  renderScore();
  renderAnswer();
  renderPolicy();
  renderMissing();
  if (result.claims.length) selectClaim(0);
  else renderReceipt(null);
}

function scheduleCheck() {
  clearTimeout(timer);
  for (const chip of byId('example-chips').children) chip.setAttribute('aria-pressed', 'false');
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
  const knownCount = cases.filter(example => example.knownFailure).length;
  byId('evaluation-summary').textContent = `${regularPasses}/${regularCount} regular cases pass, ${knownCount} known failures documented`;
}

function activateTab(tab) {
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
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && pinnedIndex !== null) { event.preventDefault(); unpin(); }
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
