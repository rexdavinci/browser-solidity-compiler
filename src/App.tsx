import React, { useEffect, useMemo, useState } from 'react';
import {
  getCompilerVersions,
  solidityCompiler,
} from '@agnostico/browser-solidity-compiler';
import './App.css';

type CompilerList = {
  releases: Record<string, string>;
  latestRelease: string;
};

type CompilerError = {
  formattedMessage: string;
  severity: 'error' | 'warning';
};

type CompilerOutput = {
  errors?: CompilerError[];
  contracts?: Record<
    string,
    Record<
      string,
      {
        abi?: unknown[];
        evm?: { bytecode?: { object?: string } };
      }
    >
  >;
};

const EXAMPLE_CONTRACT = `// SPDX-License-Identifier: MIT
pragma solidity >=0.8.20 <0.10.0;

contract Greeter {
    string public greeting;

    constructor(string memory initialGreeting) {
        greeting = initialGreeting;
    }

    function setGreeting(string memory nextGreeting) external {
        greeting = nextGreeting;
    }
}`;

function App() {
  const [versions, setVersions] = useState<CompilerList | null>(null);
  const [version, setVersion] = useState('');
  const [content, setContent] = useState(EXAMPLE_CONTRACT);
  const [output, setOutput] = useState<CompilerOutput | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'compiling' | 'done'>(
    'loading'
  );
  const [pageError, setPageError] = useState('');
  const [optimize, setOptimize] = useState(true);
  const [runs, setRuns] = useState(200);

  useEffect(() => {
    let active = true;

    getCompilerVersions()
      .then((result) => {
        if (!active) return;
        const compilerList = result as CompilerList;
        const latestPath = compilerList.releases[compilerList.latestRelease];
        setVersions(compilerList);
        setVersion(latestPath);
        setStatus('idle');
      })
      .catch((error: Error) => {
        if (!active) return;
        setPageError(error.message || 'Unable to load Solidity versions.');
        setStatus('idle');
      });

    return () => {
      active = false;
    };
  }, []);

  const contracts = useMemo(() => {
    const source = output?.contracts?.Compiled_Contracts;
    return source ? Object.entries(source) : [];
  }, [output]);

  const errors = output?.errors?.filter(({ severity }) => severity === 'error') ?? [];
  const warnings =
    output?.errors?.filter(({ severity }) => severity === 'warning') ?? [];

  const compile = async () => {
    if (!version || !content.trim() || status === 'compiling') return;

    setStatus('compiling');
    setPageError('');
    try {
      const result = (await solidityCompiler({
        version: `https://binaries.soliditylang.org/bin/${version}`,
        contractBody: content,
        options: optimize
          ? { optimizer: { enabled: true, runs } }
          : undefined,
      })) as CompilerOutput;
      setOutput(result);
    } catch (error) {
      setPageError(
        error instanceof Error ? error.message : 'The contract could not be compiled.'
      );
    } finally {
      setStatus('done');
    }
  };

  const copyBytecode = async (bytecode: string) => {
    await navigator.clipboard.writeText(bytecode);
  };

  return (
    <div className="page-shell">
      <nav className="navigation" aria-label="Main navigation">
        <a className="brand" href="#top" aria-label="Browser Solidity Compiler home">
          <span className="brand-mark">S</span>
          <span>Solidity Studio</span>
        </a>
        <div className="nav-links">
          <a className="active" href="#compiler">Compiler</a>
          <a href="#about">About</a>
          <a
            href="https://github.com/rexdavinci/browser-solidity-compiler"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </div>
      </nav>

      <main id="top">
        <section className="hero">
          <div className="eyebrow">
            <span className="status-dot" />
            Runs locally in your browser
          </div>
          <h1>
            Compile Solidity.
            <span>Without the wait.</span>
          </h1>
          <p className="hero-copy">
            A fast, private playground powered by Web Workers. Your contracts
            never leave the browser.
          </p>
          <a className="primary-link" href="#compiler">
            Open compiler <span aria-hidden="true">→</span>
          </a>
        </section>

        <section className="compiler-window" id="compiler" aria-label="Solidity compiler">
          <div className="window-bar">
            <div className="window-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <span className="window-title">solidity-playground.sol</span>
            <span className="local-badge">Local build</span>
          </div>

          <div className="compiler-toolbar">
            <label>
              Compiler
              <select
                value={version}
                onChange={(event) => setVersion(event.target.value)}
                disabled={!versions}
                aria-label="Solidity compiler version"
              >
                {!versions && <option value="">Loading versions…</option>}
                {versions &&
                  Object.entries(versions.releases)
                    .sort(([a], [b]) =>
                      b.localeCompare(a, undefined, { numeric: true })
                    )
                    .map(([release, path]) => (
                      <option key={release} value={path}>
                        {release}{release === versions.latestRelease ? ' — latest' : ''}
                      </option>
                    ))}
              </select>
            </label>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={optimize}
                onChange={(event) => setOptimize(event.target.checked)}
              />
              <span className="toggle" aria-hidden="true" />
              Optimize
            </label>

            {optimize && (
              <label className="runs-field">
                Runs
                <input
                  type="number"
                  min="1"
                  max="100000"
                  value={runs}
                  onChange={(event) =>
                    setRuns(Math.max(1, Number(event.target.value) || 1))
                  }
                />
              </label>
            )}

            <button
              className="compile-button"
              onClick={compile}
              disabled={!version || !content.trim() || status === 'compiling'}
            >
              {status === 'compiling' ? (
                <>
                  <span className="spinner" /> Compiling
                </>
              ) : (
                <>
                  Compile <span aria-hidden="true">⌘ ↵</span>
                </>
              )}
            </button>
          </div>

          <div className="workspace">
            <div className="editor-pane">
              <div className="pane-title">
                <span>Source</span>
                <span>{content.split('\n').length} lines</span>
              </div>
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                    event.preventDefault();
                    compile();
                  }
                }}
                spellCheck={false}
                aria-label="Solidity source code"
              />
            </div>

            <div className="output-pane" aria-live="polite">
              <div className="pane-title">
                <span>Output</span>
                <span className={errors.length ? 'result-error' : 'result-ok'}>
                  {status === 'compiling'
                    ? 'Working…'
                    : output
                    ? `${contracts.length} contract${contracts.length === 1 ? '' : 's'}`
                    : 'Ready'}
                </span>
              </div>

              {pageError && <div className="message error">{pageError}</div>}

              {!output && !pageError && (
                <div className="empty-state">
                  <div className="empty-icon">{'{ }'}</div>
                  <h2>Your build is ready</h2>
                  <p>Compile the contract to inspect generated bytecode.</p>
                </div>
              )}

              {errors.map((error) => (
                <pre className="message error" key={error.formattedMessage}>
                  {error.formattedMessage}
                </pre>
              ))}

              {warnings.map((warning) => (
                <pre className="message warning" key={warning.formattedMessage}>
                  {warning.formattedMessage}
                </pre>
              ))}

              {contracts.map(([name, contract]) => {
                const bytecode = contract.evm?.bytecode?.object ?? '';
                return (
                  <article className="contract-result" key={name}>
                    <div className="contract-heading">
                      <h3>{name}</h3>
                      <span>Compiled</span>
                    </div>
                    <dl>
                      <div>
                        <dt>Bytecode</dt>
                        <dd>{bytecode ? `${bytecode.length / 2} bytes` : 'Unavailable'}</dd>
                      </div>
                      <div>
                        <dt>ABI entries</dt>
                        <dd>{contract.abi?.length ?? 0}</dd>
                      </div>
                    </dl>
                    {bytecode && (
                      <button
                        className="copy-button"
                        onClick={() => copyBytecode(`0x${bytecode}`)}
                      >
                        Copy bytecode
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="feature-row" id="about">
          <div>
            <span>01</span>
            <h2>Private by design</h2>
            <p>Contracts are compiled in a local Web Worker.</p>
          </div>
          <div>
            <span>02</span>
            <h2>Warm and responsive</h2>
            <p>Compiler instances stay cached between builds.</p>
          </div>
          <div>
            <span>03</span>
            <h2>Every stable release</h2>
            <p>Select directly from Solidity’s official binaries.</p>
          </div>
        </section>
      </main>

      <footer>
        <span>Browser Solidity Compiler</span>
        <a
          href="https://github.com/rexdavinci/browser-solidity-compiler"
          target="_blank"
          rel="noreferrer"
        >
          View source
        </a>
      </footer>
    </div>
  );
}

export default App;
