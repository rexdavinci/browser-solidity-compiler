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
export declare type CompilerSources = Record<string, string>;
export declare const createCompileInput: (contractBodyOrSources: string | CompilerSources, options?: CompilerOptions) => string;
