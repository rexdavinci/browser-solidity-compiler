"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.browserSolidityCompiler = void 0;
function browserSolidityCompiler() {
    var ctx = self;
    var loadedVersion;
    var compile;
    ctx.addEventListener('message', function (_a) {
        var data = _a.data;
        var id = data.id, input = data.input, version = data.version;
        var reportError = function (error) {
            var message = error instanceof Error ? error.message : String(error);
            postMessage({ id: id, error: { name: 'CompilerError', message: message } });
        };
        if (input === 'fetch-compiler-versions') {
            fetch('https://binaries.soliditylang.org/bin/list.json', {
                cache: 'default',
            })
                .then(function (response) {
                if (!response.ok) {
                    throw new Error("Unable to fetch compiler versions (".concat(response.status, " ").concat(response.statusText, ")"));
                }
                return response.json();
            })
                .then(function (result) { return postMessage({ id: id, result: result }); })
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
            var soljson = ctx.Module;
            if (!soljson || !('_solidity_compile' in soljson)) {
                throw new Error('The Solidity compiler module did not initialize');
            }
            if (!compile) {
                compile = soljson.cwrap('solidity_compile', 'string', [
                    'string',
                    'number',
                ]);
            }
            if (!compile) {
                throw new Error('The Solidity compiler function did not initialize');
            }
            var output = JSON.parse(compile(input, 0));
            postMessage({ id: id, result: output });
        }
        catch (error) {
            reportError(error);
        }
    });
}
exports.browserSolidityCompiler = browserSolidityCompiler;
if (typeof WorkerGlobalScope !== 'undefined' &&
    self instanceof WorkerGlobalScope) {
    browserSolidityCompiler();
}
//# sourceMappingURL=browser.solidity.worker.js.map