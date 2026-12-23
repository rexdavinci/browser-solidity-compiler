declare global {
  interface Worker {
    Module: any;
  }
}

function browserSolidityCompiler() {
  const ctx: Worker = self as any;
  let loadedVersion: string | undefined;
  let compile: ((input: string, callback: number) => string) | undefined;

  ctx.addEventListener('message', ({ data }) => {
    const { id, input, version } = data;
    const reportError = (error: unknown) => {
      const message =
        error instanceof Error ? error.message : String(error);
      postMessage({ id, error: { name: 'CompilerError', message } });
    };

    if (input === 'fetch-compiler-versions') {
      fetch('https://binaries.soliditylang.org/bin/list.json', {
        cache: 'default',
      })
        .then((response) => {
        if (!response.ok) {
          throw new Error(
            `Unable to fetch compiler versions (${response.status} ${response.statusText})`
          );
        }
        return response.json();
      })
        .then((result) => postMessage({ id, result }))
        .catch(reportError);
      return;
    }

    try {
        if (typeof version !== 'string' || version.length === 0) {
          throw new TypeError('A compiler version URL is required');
        }

        if (loadedVersion !== version) {
          importScripts(version);
          loadedVersion = version;
          compile = undefined;
        }

        const soljson = ctx.Module;
        if (!soljson) {
          throw new Error('The Solidity compiler module did not initialize');
        }
        if (!compile) {
          if ('_solidity_compile' in soljson) {
            compile = soljson.cwrap('solidity_compile', 'string', [
              'string',
              'number',
            ]);
          } else if ('_compileStandard' in soljson) {
            compile = soljson.cwrap('compileStandard', 'string', [
              'string',
              'number',
            ]);
          } else {
            throw new Error(
              'The Solidity compiler does not expose a compatible compile function'
            );
          }
        }

        if (!compile) {
          throw new Error('The Solidity compiler function did not initialize');
        }
        const output = JSON.parse(compile(input, 0));
        postMessage({ id, result: output });
    } catch (error) {
      reportError(error);
    }
  });
}

if (
  typeof WorkerGlobalScope !== 'undefined' &&
  self instanceof WorkerGlobalScope
) {
  browserSolidityCompiler();
}

export { browserSolidityCompiler };
