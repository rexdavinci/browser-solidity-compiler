# Browser Solidity Compiler
Inspired by https://github.com/ethereum/solc-js, This browser solidity compiler works in your browser environments built with Reactjs, vueJS etc.

### Installation
```
npm i @agnostico/browser-solidity-compiler
```

or with yarn
```
yarn add @agnostico/browser-solidity-compiler
```

### Then import your application
```
import { solidityCompiler, getCompilerVersions } from "@agnostico/browser-solidity-compiler";
```
##### To load available solidity versions from https://binaries.soliditylang.org/bin/list.json

```
await getCompilerVersions()
```
This returns an object containing
1. Release versions
2. Latest release version
3. Builds (releases + nightly versions)

##### To compile a contract
```
await solidityCompiler({
  version: `https://binaries.soliditylang.org/bin/${version}`,
  contractBody: content,
  options,
})
```

To compile multiple files while preserving imports, provide `sources` instead
of `contractBody`:

```ts
await solidityCompiler({
  version: `https://binaries.soliditylang.org/bin/${version}`,
  sources: {
    'Token.sol': 'contract Token {}',
    'App.sol': 'import "./Token.sol"; contract App is Token {}',
  },
});
```

Provide either `contractBody` or `sources` for each request.
When `version` is omitted or set to `"auto"`, the compiler fetches available
releases and selects the latest version that satisfies all Solidity pragma
constraints found in the provided sources (comments are ignored while scanning
for pragmas).

| Name | Type | Required | Default
|-|-|-|-|
| version | `string` | No | `"auto"` (pragma-based) | 
| contractBody | `string` | One of `contractBody` or `sources` |
| sources | `Record<string, string>` | One of `contractBody` or `sources` |
| options | `object` | No | { } |
| timeoutMs | `number` | No | `300000` |

The options parameter currently ONLY supports the choice to add optimization

```
options.optimizer = {
  enabled: boolean,
  runs: number,
}
```

Compilers are cached per version and reused, so repeated compilations avoid
re-downloading and re-initializing the Solidity WebAssembly module. Call
`disposeSolidityCompiler()` when your application unmounts or otherwise no
longer needs the compiler.

[example](https://github.com/rexdavinci/browser-solidity-compiler/tree/example)




