"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (_) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.browserSolidityCompiler = void 0;
function browserSolidityCompiler() {
    var _this = this;
    var ctx = self;
    var loadedVersion;
    var compile;
    ctx.addEventListener('message', function (_a) {
        var data = _a.data;
        return __awaiter(_this, void 0, void 0, function () {
            var id, input, version, response, result, soljson, output, error_1, message;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        id = data.id, input = data.input, version = data.version;
                        _b.label = 1;
                    case 1:
                        _b.trys.push([1, 6, , 7]);
                        if (!(input === 'fetch-compiler-versions')) return [3 /*break*/, 4];
                        return [4 /*yield*/, fetch('https://binaries.soliditylang.org/bin/list.json', { cache: 'default' })];
                    case 2:
                        response = _b.sent();
                        if (!response.ok) {
                            throw new Error("Unable to fetch compiler versions (".concat(response.status, " ").concat(response.statusText, ")"));
                        }
                        return [4 /*yield*/, response.json()];
                    case 3:
                        result = _b.sent();
                        postMessage({ id: id, result: result });
                        return [3 /*break*/, 5];
                    case 4:
                        if (typeof version !== 'string' || version.length === 0) {
                            throw new TypeError('A compiler version URL is required');
                        }
                        if (loadedVersion !== version) {
                            importScripts(version);
                            loadedVersion = version;
                            compile = undefined;
                        }
                        soljson = ctx.Module;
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
                        output = JSON.parse(compile(input, 0));
                        postMessage({ id: id, result: output });
                        _b.label = 5;
                    case 5: return [3 /*break*/, 7];
                    case 6:
                        error_1 = _b.sent();
                        message = error_1 instanceof Error ? error_1.message : String(error_1);
                        postMessage({ id: id, error: { name: 'CompilerError', message: message } });
                        return [3 /*break*/, 7];
                    case 7: return [2 /*return*/];
                }
            });
        });
    });
}
exports.browserSolidityCompiler = browserSolidityCompiler;
if (typeof WorkerGlobalScope !== 'undefined' &&
    self instanceof WorkerGlobalScope) {
    browserSolidityCompiler();
}
//# sourceMappingURL=browser.solidity.worker.js.map