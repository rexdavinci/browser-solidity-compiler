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

type UploadedSource = {
  name: string;
  content: string;
};

type MultiFileRequest = {
  version: string;
  sources: Record<string, string>;
  options?: Parameters<typeof solidityCompiler>[0]['options'];
  timeoutMs?: number;
};

type CompilerCall = (
  request: Parameters<typeof solidityCompiler>[0] | MultiFileRequest
) => ReturnType<typeof solidityCompiler>;

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MAX_TOTAL_SIZE = 10 * 1024 * 1024;

const readFile = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(String(reader.result)));
    reader.addEventListener('error', () =>
      reject(new Error(`Unable to read ${file.name}.`))
    );
    reader.readAsText(file);
  });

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
  const [uploadedSources, setUploadedSources] = useState<UploadedSource[]>([]);
  const [activeSource, setActiveSource] = useState('');
  const [isDragging, setIsDragging] = useState(false);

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
    return Object.entries(output?.contracts ?? {}).flatMap(
      ([source, sourceContracts]) =>
        Object.entries(sourceContracts).map(([name, contract]) => ({
          source,
          name,
          contract,
        }))
    );
  }, [output]);

  const errors = output?.errors?.filter(({ severity }) => severity === 'error') ?? [];
  const warnings =
    output?.errors?.filter(({ severity }) => severity === 'warning') ?? [];
  const currentContent =
    uploadedSources.find(({ name }) => name === activeSource)?.content ?? content;
  const hasInput =
    uploadedSources.length > 0
      ? uploadedSources.some(({ content: source }) => source.trim().length > 0)
      : content.trim().length > 0;

  const loadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    const solidityFiles = files.filter(({ name }) =>
      name.toLowerCase().endsWith('.sol')
    );

    if (solidityFiles.length === 0) {
      setPageError('Choose one or more .sol files.');
      return;
    }
    if (solidityFiles.some(({ size }) => size > MAX_FILE_SIZE)) {
      setPageError('Each Solidity file must be smaller than 2 MB.');
      return;
    }
    if (solidityFiles.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_SIZE) {
      setPageError('The selected Solidity files must total less than 10 MB.');
      return;
    }

    try {
      const loaded = await Promise.all(
        solidityFiles.map(async (file) => ({
          name: file.webkitRelativePath || file.name,
          content: await readFile(file),
        }))
      );

      setUploadedSources((existing) => {
        const byName = new Map(existing.map((source) => [source.name, source]));
        loaded.forEach((source) => byName.set(source.name, source));
        return Array.from(byName.values());
      });
      setActiveSource(loaded[0].name);
      setOutput(null);
      setPageError('');
    } catch (error) {
      setPageError(
        error instanceof Error ? error.message : 'The selected files could not be read.'
      );
    }
  };

  const compile = async () => {
    if (!version || !hasInput || status === 'compiling') return;

    setStatus('compiling');
    setPageError('');
    try {
      const compilerVersion = `https://binaries.soliditylang.org/bin/${version}`;
      const options = optimize
        ? { optimizer: { enabled: true, runs } }
        : undefined;
      const request:
        | Parameters<typeof solidityCompiler>[0]
        | MultiFileRequest =
        uploadedSources.length > 0
          ? {
              version: compilerVersion,
              sources: Object.fromEntries(
                uploadedSources.map(({ name, content: source }) => [name, source])
              ),
              options,
            }
          : {
              version: compilerVersion,
              contractBody: content,
              options,
            };
      const result = (await (solidityCompiler as CompilerCall)(
        request
      )) as CompilerOutput;
      setOutput(result);
    } catch (error) {
      setPageError(
        error instanceof Error ? error.message : 'The contract could not be compiled.'
      );
    } finally {
      setStatus('done');
    }
  };

  const copyValue = async (value: string) => {
    await navigator.clipboard.writeText(value);
  };

  const updateActiveContent = (nextContent: string) => {
    if (!activeSource) {
      setContent(nextContent);
      return;
    }
    setUploadedSources((sources) =>
      sources.map((source) =>
        source.name === activeSource
          ? { ...source, content: nextContent }
          : source
      )
    );
  };

  const clearUploads = () => {
    setUploadedSources([]);
    setActiveSource('');
    setOutput(null);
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
            <span className="window-title">
              {activeSource || 'solidity-playground.sol'}
            </span>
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

            <label className="upload-button">
              <input
                type="file"
                accept=".sol,text/plain"
                multiple
                onChange={(event) => {
                  if (event.target.files) {
                    void loadFiles(event.target.files);
                  }
                  event.target.value = '';
                }}
              />
              Upload .sol files
            </label>

            <button
              className="compile-button"
              onClick={compile}
              disabled={!version || !hasInput || status === 'compiling'}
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
            <div
              className={`editor-pane${isDragging ? ' is-dragging' : ''}`}
              onDragEnter={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                  setIsDragging(false);
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                setIsDragging(false);
                void loadFiles(event.dataTransfer.files);
              }}
            >
              <div className="pane-title">
                <span>Source</span>
                <span>{currentContent.split('\n').length} lines</span>
              </div>
              {uploadedSources.length > 0 && (
                <div className="file-strip" aria-label="Uploaded Solidity files">
                  {uploadedSources.map(({ name }) => (
                    <button
                      className={activeSource === name ? 'active' : ''}
                      key={name}
                      onClick={() => setActiveSource(name)}
                      title={name}
                    >
                      {name}
                    </button>
                  ))}
                  <button className="clear-files" onClick={clearUploads}>
                    Clear uploads
                  </button>
                </div>
              )}
              <textarea
                value={currentContent}
                onChange={(event) => updateActiveContent(event.target.value)}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                    event.preventDefault();
                    compile();
                  }
                }}
                spellCheck={false}
                aria-label="Solidity source code"
              />
              {isDragging && (
                <div className="drop-message">
                  <strong>Drop your .sol files</strong>
                  <span>Relative imports keep working by filename.</span>
                </div>
              )}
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

              {contracts.map(({ source, name, contract }) => {
                const bytecode = contract.evm?.bytecode?.object ?? '';
                return (
                  <article className="contract-result" key={`${source}:${name}`}>
                    <div className="contract-heading">
                      <div>
                        <h3>{name}</h3>
                        {source !== 'Compiled_Contracts' && <small>{source}</small>}
                      </div>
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
                    <div className="artifact-actions">
                      {bytecode && (
                        <button
                          className="copy-button"
                          onClick={() => copyValue(`0x${bytecode}`)}
                        >
                          Copy bytecode
                        </button>
                      )}
                      {contract.abi && (
                        <button
                          className="copy-button"
                          onClick={() =>
                            copyValue(JSON.stringify(contract.abi, null, 2))
                          }
                        >
                          Copy ABI
                        </button>
                      )}
                    </div>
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
            <h2>Import-ready uploads</h2>
            <p>Upload related .sol files and preserve relative imports.</p>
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
