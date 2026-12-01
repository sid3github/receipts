import { readFile } from 'node:fs/promises';
import { checkAnswer } from './checker.js';

const USAGE = 'Usage: node cli.js <policy.txt> <answer.txt> [--json] [--require "fact" ...]';

function parseArgs(args) {
  const files = [];
  const required = [];
  let json = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--json') json = true;
    else if (arg === '--require') {
      const fact = args[++i];
      if (!fact?.trim() || fact.startsWith('--')) throw new Error('--require needs a fact.');
      required.push(fact);
    } else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else files.push(arg);
  }
  if (files.length !== 2) throw new Error('Provide a policy file and an answer file.');
  return { files, required, json };
}

function printHuman({ claims, missing, summary }) {
  const labels = {
    SUPPORTED: '✓ SUPPORTED',
    NOT_SUPPORTED: '✗ NOT SUPPORTED',
    CONTRADICTED: '⚠ CONTRADICTED',
  };
  for (const claim of claims) {
    console.log(`${labels[claim.verdict]} ${JSON.stringify(claim.text)}`);
    const evidence = claim.evidence;
    const percentage = `${(claim.score * 100).toFixed(1)}%`;
    const source = claim.verdict === 'NOT_SUPPORTED'
      ? (evidence && claim.score > 0 ? `closest: policy sentence ${evidence.sentence} (${percentage})` : 'no related policy sentence')
      : (evidence ? `policy sentence ${evidence.sentence}: ${evidence.text}` : 'no policy evidence');
    console.log(`  ${source} | ${claim.reason} | score: ${percentage}`);
  }
  if (missing.length) {
    console.log('Missing:');
    for (const fact of missing) console.log(`  - ${fact}`);
  }
  console.log(`${claims.length} claims: ${summary.supported} supported, ${summary.notSupported} not supported, ${summary.contradicted} contradicted`);
}

async function main() {
  let options;
  let reference;
  let answer;
  try {
    options = parseArgs(process.argv.slice(2));
    [reference, answer] = await Promise.all(options.files.map(async file => {
      try { return await readFile(file, 'utf8'); }
      catch { throw new Error(`Cannot read file: ${file}`); }
    }));
  } catch (error) {
    console.error(error.message);
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  const result = checkAnswer(reference, answer, { required: options.required });
  if (options.json) console.log(JSON.stringify(result, null, 2));
  else printHuman(result);
  process.exitCode = result.claims.every(claim => claim.verdict === 'SUPPORTED') && !result.missing.length ? 0 : 1;
}

await main();
