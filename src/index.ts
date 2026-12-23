import { browserSolidityCompiler } from './browser.solidity.worker';
import {
  CompilerOptions,
  CompilerSources,
  createCompileInput,
} from './helpers';

let currentId = 0;
let workerScriptUrl: string | undefined;
let versionsPromise: Promise<unknown> | undefined;
const SOLC_BIN_BASE_URL = 'https://binaries.soliditylang.org/bin/';

interface PooledWorker {
  worker: Worker;
  pending: Map<
    number,
    {
      resolve: (value: unknown) => void;
      reject: (reason: unknown) => void;
      timeoutId: ReturnType<typeof setTimeout>;
    }
  >;
}

const workerPools = new Map<string, PooledWorker>();

export class SolidityCompilerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SolidityCompilerError';
  }
}

export interface SolidityCompilerRequest {
  version?: string;
  contractBody?: string;
  sources?: CompilerSources;
  options?: CompilerOptions;
  timeoutMs?: number;
}

interface CompilerVersionListResponse {
  releases?: Record<string, string>;
}

interface Semver {
  major: number;
  minor: number;
  patch: number;
}

const stripComments = (source: string): string =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

const parseSemver = (value: string): Semver | null => {
  const match = value.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) {
    return null;
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
};

const compareSemver = (a: Semver, b: Semver): number => {
  if (a.major !== b.major) {
    return a.major - b.major;
  }
  if (a.minor !== b.minor) {
    return a.minor - b.minor;
  }
  return a.patch - b.patch;
};

const matchesComparator = (
  version: Semver,
  operator: string,
  expected: Semver
): boolean => {
  const comparison = compareSemver(version, expected);
  if (operator === '>') {
    return comparison > 0;
  }
  if (operator === '>=') {
    return comparison >= 0;
  }
  if (operator === '<') {
    return comparison < 0;
  }
  if (operator === '<=') {
    return comparison <= 0;
  }
  if (operator === '=' || operator === '') {
    return comparison === 0;
  }
  return false;
};

const matchesCaretRange = (version: Semver, expected: Semver): boolean => {
  if (compareSemver(version, expected) < 0) {
    return false;
  }

  if (expected.major > 0) {
    return version.major === expected.major;
  }
  if (expected.minor > 0) {
    return version.major === 0 && version.minor === expected.minor;
  }
  return (
    version.major === 0 &&
    version.minor === 0 &&
    version.patch === expected.patch
  );
};

const matchesTildeRange = (version: Semver, expected: Semver): boolean => {
  if (compareSemver(version, expected) < 0) {
    return false;
  }
  return version.major === expected.major && version.minor === expected.minor;
};

const matchesTerm = (version: Semver, term: string): boolean => {
  const match = term.match(/^(>=|<=|>|<|=|\^|~)?\s*(\d+\.\d+\.\d+)$/);
  if (!match) {
    return false;
  }

  const operator = match[1] || '';
  const expected = parseSemver(match[2]);
  if (!expected) {
    return false;
  }

  if (operator === '^') {
    return matchesCaretRange(version, expected);
  }
  if (operator === '~') {
    return matchesTildeRange(version, expected);
  }
  return matchesComparator(version, operator, expected);
};

const matchesPragma = (version: Semver, pragma: string): boolean => {
  const disjunctiveGroups = pragma
    .split('||')
    .map((group) => group.trim())
    .filter((group) => group.length > 0);

  if (disjunctiveGroups.length === 0) {
    return false;
  }

  return disjunctiveGroups.some((group) => {
    const terms = group.split(/\s+/).filter((term) => term.length > 0);
    if (terms.length === 0) {
      return false;
    }
    return terms.every((term) => matchesTerm(version, term));
  });
};

const getPragmas = (sourceTexts: string[]): string[] =>
  sourceTexts.flatMap((source) => {
    const matches = stripComments(source).matchAll(
      /\bpragma\s+solidity\s+([^;]+);/g
    );
    return Array.from(matches, (match) => match[1].trim());
  });

const resolveAutoCompilerVersion = (
  sourceTexts: string[],
  releases: Record<string, string>
): string => {
  const pragmas = getPragmas(sourceTexts);
  const parsedReleases = Object.entries(releases)
    .map(([version, filename]) => ({
      version,
      filename,
      parsed: parseSemver(version),
    }))
    .filter(
      (entry): entry is { version: string; filename: string; parsed: Semver } =>
        entry.parsed !== null
    )
    .sort((a, b) => compareSemver(b.parsed, a.parsed));

  if (parsedReleases.length === 0) {
    throw new Error('No compiler releases are available');
  }

  if (pragmas.length === 0) {
    return `${SOLC_BIN_BASE_URL}${parsedReleases[0].filename}`;
  }

  const matched = parsedReleases.find((entry) =>
    pragmas.every((pragma) => matchesPragma(entry.parsed, pragma))
  );

  if (!matched) {
    throw new Error(
      `No Solidity compiler release matches pragmas: ${pragmas.join(', ')}`
    );
  }

  return `${SOLC_BIN_BASE_URL}${matched.filename}`;
};

const getCompilerVersionUrl = async ({
  version,
  contractBody,
  sources,
}: SolidityCompilerRequest): Promise<string> => {
  if (typeof version === 'string' && version.length > 0 && version !== 'auto') {
    return version;
  }

  const versionsResponse = (await getCompilerVersions()) as CompilerVersionListResponse;
  const releases = versionsResponse.releases;
  if (!releases || typeof releases !== 'object') {
    throw new Error('Unable to resolve compiler versions');
  }

  const sourceTexts =
    typeof contractBody === 'string' ? [contractBody] : Object.values(sources || {});

  return resolveAutoCompilerVersion(sourceTexts, releases);
};

const getWorkerScriptUrl = (): string => {
  if (!workerScriptUrl) {
    workerScriptUrl = URL.createObjectURL(
      new Blob([`(${browserSolidityCompiler})()`], {
        type: 'application/javascript',
      })
    );
  }
  return workerScriptUrl;
};

const getPooledWorker = (key: string): PooledWorker => {
  const existing = workerPools.get(key);
  if (existing) {
    return existing;
  }

  const worker = new Worker(getWorkerScriptUrl());
  const pooled: PooledWorker = {
    worker,
    pending: new Map(),
  };

  worker.addEventListener('message', ({ data }: MessageEvent) => {
    const request = pooled.pending.get(data.id);
    if (!request) {
      return;
    }
    pooled.pending.delete(data.id);
    clearTimeout(request.timeoutId);

    if (data.error) {
      request.reject(
        new SolidityCompilerError(
          typeof data.error === 'string'
            ? data.error
            : data.error.message || 'Solidity compilation failed'
        )
      );
    } else {
      request.resolve(data.result);
    }
  });

  worker.addEventListener('error', (event: ErrorEvent) => {
    pooled.pending.forEach((request) => {
      clearTimeout(request.timeoutId);
      request.reject(
        new SolidityCompilerError(
          event.message || 'The Solidity compiler worker failed'
        )
      );
    });
    pooled.pending.clear();
    workerPools.delete(key);
    worker.terminate();
  });

  workerPools.set(key, pooled);
  return pooled;
};

const requestWorker = (
  poolKey: string,
  payload: Record<string, unknown>,
  timeoutMs: number
): Promise<unknown> => {
  const pooled = getPooledWorker(poolKey);
  const id = currentId++;

  return new Promise((resolve, reject) => {
    const timeoutId = globalThis.setTimeout(() => {
      pooled.pending.delete(id);
      if (pooled.pending.size === 0) {
        workerPools.delete(poolKey);
        pooled.worker.terminate();
      }
      reject(
        new SolidityCompilerError(
          `Solidity compiler request timed out after ${timeoutMs}ms`
        )
      );
    }, timeoutMs);

    pooled.pending.set(id, { resolve, reject, timeoutId });
    pooled.worker.postMessage({ id, ...payload });
  });
};

export const solidityCompiler = async ({
  version,
  contractBody,
  sources,
  options,
  timeoutMs = 300000,
}: SolidityCompilerRequest): Promise<unknown> => {
  if (typeof Worker === 'undefined') {
    throw new SolidityCompilerError('Web Workers are not supported by this browser');
  }
  if (
    (typeof contractBody === 'undefined') ===
    (typeof sources === 'undefined')
  ) {
    throw new TypeError('Provide either contractBody or sources, but not both');
  }
  if (timeoutMs <= 0) {
    throw new RangeError('timeoutMs must be greater than zero');
  }

  const input = createCompileInput(
    (typeof contractBody === 'string' ? contractBody : sources) as
      | string
      | CompilerSources,
    options
  );
  const resolvedVersion = await getCompilerVersionUrl({
    version,
    contractBody,
    sources,
  });
  if (typeof resolvedVersion !== 'string' || resolvedVersion.length === 0) {
    throw new TypeError('A compiler version URL is required');
  }

  return requestWorker(resolvedVersion, { input, version: resolvedVersion }, timeoutMs);
};

export const getCompilerVersions = async (
  timeoutMs = 30000
): Promise<unknown> => {
  if (typeof Worker === 'undefined') {
    throw new SolidityCompilerError('Web Workers are not supported by this browser');
  }
  if (timeoutMs <= 0) {
    throw new RangeError('timeoutMs must be greater than zero');
  }
  if (!versionsPromise) {
    versionsPromise = requestWorker(
      'compiler-versions',
      { input: 'fetch-compiler-versions' },
      timeoutMs
    ).catch((error) => {
      versionsPromise = undefined;
      throw error;
    });
  }
  return versionsPromise;
};

export const disposeSolidityCompiler = (): void => {
  workerPools.forEach(({ worker }) => worker.terminate());
  workerPools.clear();
  versionsPromise = undefined;
  if (workerScriptUrl) {
    URL.revokeObjectURL(workerScriptUrl);
    workerScriptUrl = undefined;
  }
};

export { createCompileInput };
export type { CompilerOptions, CompilerSources };
