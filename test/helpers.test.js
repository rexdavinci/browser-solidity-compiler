const test = require('node:test');
const assert = require('node:assert/strict');
const { createCompileInput } = require('../dist/helpers');

test('createCompileInput creates standard JSON input', () => {
  const input = JSON.parse(
    createCompileInput('contract C {}', {
      optimizer: { enabled: true, runs: 200 },
    })
  );

  assert.equal(input.language, 'Solidity');
  assert.equal(input.sources.Compiled_Contracts.content, 'contract C {}');
  assert.deepEqual(input.settings.optimizer, { enabled: true, runs: 200 });
  assert.deepEqual(input.settings.outputSelection['*']['*'], ['*']);
});

test('createCompileInput rejects invalid contract bodies', () => {
  assert.throws(
    () => createCompileInput(null),
    /contractBody must be a string/
  );
});
