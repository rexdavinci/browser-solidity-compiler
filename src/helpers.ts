export interface CompilerOptions {
  optimizer?: {
    enabled: boolean;
    runs: number;
  };
  evmVersion?: string;
  viaIR?: boolean;
  remappings?: string[];
  libraries?: Record<string, Record<string, string>>;
  [key: string]: unknown;
}

export type CompilerSources = Record<string, string>;

export const createCompileInput = (
  contractBodyOrSources: string | CompilerSources,
  options: CompilerOptions = {}
): string => {
  let sources: CompilerSources;

  if (typeof contractBodyOrSources === 'string') {
    sources = { Compiled_Contracts: contractBodyOrSources };
  } else if (
    contractBodyOrSources &&
    typeof contractBodyOrSources === 'object' &&
    !Array.isArray(contractBodyOrSources) &&
    Object.values(contractBodyOrSources).every(
      (source) => typeof source === 'string'
    )
  ) {
    sources = contractBodyOrSources;
  } else {
    throw new TypeError(
      'compiler input must be a string or a record of named source strings'
    );
  }

  if (Object.keys(sources).length === 0) {
    throw new TypeError('at least one Solidity source is required');
  }

  const { outputSelection, ...settings } = options;

  return JSON.stringify({
    language: 'Solidity',
    sources: Object.fromEntries(
      Object.entries(sources).map(([name, content]) => [name, { content }])
    ),
    settings: {
      ...settings,
      outputSelection: {
        ...(typeof outputSelection === 'object' && outputSelection !== null
          ? (outputSelection as Record<string, unknown>)
          : {}),
        '*': {
          '*': ['*'],
        },
      },
    },
  });
};