import assert from 'node:assert/strict';
import test from 'node:test';
import { incidents } from '../src/incidents.js';
import { encodeInput, inputGuide, languageNames, starter } from '../src/languages.js';
import { escape } from '../src/html.js';

test('encodeInput follows the documented stdin format', () => {
  assert.equal(encodeInput([[7, 11, 3]]), '3\n7 11 3\n');
  assert.equal(encodeInput([[]]), '0\n');
  assert.equal(encodeInput([[120, 180], 180]), '2\n120 180\n180\n');
  assert.equal(encodeInput([[[2, 40], [3, 43]]]), '2 2\n2 40\n3 43\n');
  assert.equal(encodeInput([-1]), '-1\n');
});

test('every incident probe encodes without losing values', () => {
  for (const incident of incidents) {
    for (const { args } of incident.tests) {
      const encoded = encodeInput(args);
      assert.ok(encoded.endsWith('\n'), incident.id);
      for (const value of args.flat(2)) {
        assert.ok(encoded.split(/\s+/).includes(String(value)), `${incident.id} keeps ${value}`);
      }
    }
  }
});

test('inputGuide names each parameter and starter covers all eight languages', () => {
  const guide = inputGuide(incidents[1]);
  assert.match(guide, /heights \(integer array\), limit \(integer\)/);
  assert.match(guide, /Print one JSON value/);

  assert.deepEqual(Object.keys(languageNames),
    ['javascript', 'python', 'c', 'cpp', 'csharp', 'go', 'java', 'rust']);
  for (const language of Object.keys(languageNames)) {
    assert.ok(starter(incidents[0], language).length > 0, language);
  }
  assert.equal(starter(incidents[0], 'javascript'), incidents[0].starter);
  assert.equal(starter(incidents[0], 'cobol'), incidents[0].starter);
});

test('escape neutralizes markup in user-controlled text', () => {
  assert.equal(escape('<script>"x" & \'y\'</script>'),
    '&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;');
  assert.equal(escape(42), '42');
});
