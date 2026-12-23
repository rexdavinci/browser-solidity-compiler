import { CompilerOptions, createCompileInput } from './helpers';
export declare class SolidityCompilerError extends Error {
    constructor(message: string);
}
export interface SolidityCompilerRequest {
    version: string;
    contractBody: string;
    options?: CompilerOptions;
    timeoutMs?: number;
}
export declare const solidityCompiler: ({ version, contractBody, options, timeoutMs, }: SolidityCompilerRequest) => Promise<unknown>;
export declare const getCompilerVersions: (timeoutMs?: number) => Promise<unknown>;
export declare const disposeSolidityCompiler: () => void;
export { createCompileInput };
export type { CompilerOptions };
