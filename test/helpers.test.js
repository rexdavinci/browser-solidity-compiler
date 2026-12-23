const test = require('node:test');
const assert = require('node:assert/strict');
const { createCompileInput } = require('../dist/helpers');
const {
  browserSolidityCompiler,
} = require('../dist/browser.solidity.worker');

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
    /compiler input must be a string/
  );
});

test('createCompileInput preserves named sources for multi-file imports', () => {
  const input = JSON.parse(
    createCompileInput({
      'contracts/Token.sol': 'contract Token {}',
      'contracts/App.sol':
        'import "./Token.sol"; contract App is Token {}',
    })
  );

  assert.deepEqual(Object.keys(input.sources), [
    'contracts/Token.sol',
    'contracts/App.sol',
  ]);
  assert.equal(
    input.sources['contracts/App.sol'].content,
    'import "./Token.sol"; contract App is Token {}'
  );
});

test('createCompileInput requires at least one source', () => {
  assert.throws(
    () => createCompileInput({}),
    /at least one Solidity source/
  );
});

test('serialized worker has no external async helper dependency', () => {
  assert.doesNotMatch(browserSolidityCompiler.toString(), /__awaiter/);
});

test('serialized worker supports legacy compileStandard fallback', () => {
  const serializedWorker = browserSolidityCompiler.toString();
  assert.match(serializedWorker, /_compileStandard/);
  assert.match(serializedWorker, /compileStandard/);
});
