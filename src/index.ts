import { browserSolidityCompiler } from './browser.solidity.worker';
import {
  CompilerOptions,
  CompilerSources,
  createCompileInput,
} from './helpers';

let currentId = 0;
let workerScriptUrl: string | undefined;
let versionsPromise: Promise<unknown> | undefined;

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
  version: string;
  contractBody?: string;
  sources?: CompilerSources;
  options?: CompilerOptions;
  timeoutMs?: number;
}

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
  if (typeof version !== 'string' || version.length === 0) {
    throw new TypeError('A compiler version URL is required');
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
  return requestWorker(version, { input, version }, timeoutMs);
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
