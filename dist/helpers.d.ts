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
export declare const createCompileInput: (contractBody: string, options?: CompilerOptions) => string;
