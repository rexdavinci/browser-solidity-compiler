const test = require('node:test');
const assert = require('node:assert/strict');
const {
  solidityCompiler,
  disposeSolidityCompiler,
} = require('../dist/index');

const installBrowserMocks = (postMessageHandler) => {
  const originalWorker = global.Worker;
  const originalURL = global.URL;
  const originalBlob = global.Blob;

  class MockWorker {
    constructor() {
      this.handlers = { message: [], error: [] };
    }

    addEventListener(type, cb) {
      this.handlers[type].push(cb);
    }

    postMessage(payload) {
      setTimeout(() => {
        this.handlers.message.forEach((handler) =>
          handler({ data: postMessageHandler(payload) })
        );
      }, 0);
    }

    terminate() {}
  }

  global.Worker = MockWorker;
  global.URL = {
    createObjectURL: () => 'blob://mock-worker',
    revokeObjectURL: () => undefined,
  };
  global.Blob = function Blob(parts, options) {
    this.parts = parts;
    this.options = options;
  };

  return () => {
    disposeSolidityCompiler();
    global.Worker = originalWorker;
    global.URL = originalURL;
    global.Blob = originalBlob;
  };
};

test('solidityCompiler can auto-resolve compiler version from pragma constraints', async () => {
  const restore = installBrowserMocks((payload) => {
    if (payload.input === 'fetch-compiler-versions') {
      return {
        id: payload.id,
        result: {
          releases: {
            '0.8.17': 'soljson-v0.8.17+commit.8df45f5f.js',
            '0.8.20': 'soljson-v0.8.20+commit.a1b79de6.js',
            '0.8.29': 'soljson-v0.8.29+commit.ab55807c.js',
            '0.9.0': 'soljson-v0.9.0+commit.fake.js',
          },
        },
      };
    }

    return {
      id: payload.id,
      result: { compilerVersion: payload.version },
    };
  });

  try {
    const result = await solidityCompiler({
      version: 'auto',
      contractBody:
        'pragma solidity >=0.8.0 <0.9.0; contract C { function x() public pure returns(uint){ return 1; } }',
      timeoutMs: 1000,
    });

    assert.equal(
      result.compilerVersion,
      'https://binaries.soliditylang.org/bin/soljson-v0.8.29+commit.ab55807c.js'
    );
  } finally {
    restore();
  }
});

test('solidityCompiler supports omitted version with pragma-based auto resolution', async () => {
  const restore = installBrowserMocks((payload) => {
    if (payload.input === 'fetch-compiler-versions') {
      return {
        id: payload.id,
        result: {
          releases: {
            '0.8.25': 'soljson-v0.8.25+commit.b61c2a91.js',
          },
        },
      };
    }

    return {
      id: payload.id,
      result: { compilerVersion: payload.version },
    };
  });

  try {
    const result = await solidityCompiler({
      contractBody:
        'pragma solidity ^0.8.0; contract C { function x() public pure returns(uint){ return 1; } }',
      timeoutMs: 1000,
    });

    assert.equal(
      result.compilerVersion,
      'https://binaries.soliditylang.org/bin/soljson-v0.8.25+commit.b61c2a91.js'
    );
  } finally {
    restore();
  }
});
