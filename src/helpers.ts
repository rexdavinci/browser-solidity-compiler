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

export const createCompileInput = (
  contractBody: string,
  options: CompilerOptions = {}
): string => {
  if (typeof contractBody !== 'string') {
    throw new TypeError('contractBody must be a string');
  }

  const { outputSelection, ...settings } = options;

  return JSON.stringify({
    language: 'Solidity',
    sources: {
      'Compiled_Contracts': {
        content: contractBody,
      },
    },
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