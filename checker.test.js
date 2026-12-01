import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswer } from './checker.js';
import { policy, cases } from './cases.js';

const results = [];
const paragraphPolicy = policy.trim().split('\n').join(' ');

for (const example of cases) {
  const options = example.knownFailure ? { todo: example.why } : {};
  test(`${example.id}. ${example.name}`, options, () => {
    const result = checkAnswer(policy, example.answer, { required: example.required });
    const verdicts = result.claims.map(claim => claim.verdict);
    const row = {
      case: `${example.id}. ${example.name}`,
      expected: example.expected.join(', '),
      got: verdicts.join(', '),
      result: 'PASS',
      knownFailure: Boolean(example.knownFailure),
    };
    results.push(row);
    try {
      assert.deepEqual(verdicts, example.expected);
      if (example.required) assert.deepEqual(result.missing, example.expectedMissing);
    } catch (error) {
      row.result = example.knownFailure ? 'KNOWN FAILURE' : 'FAIL';
      throw error;
    }
  });
}

test('paragraph policy preserves independent facts', () => {
  const result = checkAnswer(paragraphPolicy,
    'You can return items within 30 days. Gift cards can be returned.');
  assert.deepEqual(result.claims.map(claim => claim.verdict), ['SUPPORTED', 'CONTRADICTED']);
});

test('evidence offsets select the original reference text', () => {
  for (const reference of [policy, paragraphPolicy]) {
    for (const example of cases) {
      const { claims } = checkAnswer(reference, example.answer);
      assert.ok(claims.length > 0);
      for (const { evidence } of claims) {
        assert.ok(evidence, `Missing evidence for case ${example.id}`);
        assert.equal(reference.slice(evidence.start, evidence.end), evidence.text);
      }
    }
  }
});

test('empty answer returns zero claims without throwing', () => {
  let result;
  assert.doesNotThrow(() => { result = checkAnswer(policy, ''); });
  assert.deepEqual(result.claims, []);
});

after(() => {
  console.table(results, ['case', 'expected', 'got', 'result']);
  const regular = cases.filter(example => !example.knownFailure).length;
  const passed = results.filter(row => !row.knownFailure && row.result === 'PASS').length;
  const known = cases.filter(example => example.knownFailure).length;
  console.log(`${passed}/${regular} regular cases pass, ${known} known failures documented`);
});
