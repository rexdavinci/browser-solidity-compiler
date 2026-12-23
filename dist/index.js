"use strict";
var __extends = (this && this.__extends) || (function () {
    var extendStatics = function (d, b) {
        extendStatics = Object.setPrototypeOf ||
            ({ __proto__: [] } instanceof Array && function (d, b) { d.__proto__ = b; }) ||
            function (d, b) { for (var p in b) if (Object.prototype.hasOwnProperty.call(b, p)) d[p] = b[p]; };
        return extendStatics(d, b);
    };
    return function (d, b) {
        if (typeof b !== "function" && b !== null)
            throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
        extendStatics(d, b);
        function __() { this.constructor = d; }
        d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
})();
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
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
exports.createCompileInput = exports.disposeSolidityCompiler = exports.getCompilerVersions = exports.solidityCompiler = exports.SolidityCompilerError = void 0;
var browser_solidity_worker_1 = require("./browser.solidity.worker");
var helpers_1 = require("./helpers");
Object.defineProperty(exports, "createCompileInput", { enumerable: true, get: function () { return helpers_1.createCompileInput; } });
var currentId = 0;
var workerScriptUrl;
var versionsPromise;
var SOLC_BIN_BASE_URL = 'https://binaries.soliditylang.org/bin/';
var workerPools = new Map();
var SolidityCompilerError = /** @class */ (function (_super) {
    __extends(SolidityCompilerError, _super);
    function SolidityCompilerError(message) {
        var _this = _super.call(this, message) || this;
        _this.name = 'SolidityCompilerError';
        return _this;
    }
    return SolidityCompilerError;
}(Error));
exports.SolidityCompilerError = SolidityCompilerError;
var stripComments = function (source) {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
};
var parseSemver = function (value) {
    var match = value.match(/^(\d+)\.(\d+)\.(\d+)$/);
    if (!match) {
        return null;
    }
    return {
        major: Number(match[1]),
        minor: Number(match[2]),
        patch: Number(match[3]),
    };
};
var compareSemver = function (a, b) {
    if (a.major !== b.major) {
        return a.major - b.major;
    }
    if (a.minor !== b.minor) {
        return a.minor - b.minor;
    }
    return a.patch - b.patch;
};
var matchesComparator = function (version, operator, expected) {
    var comparison = compareSemver(version, expected);
    if (operator === '>') {
        return comparison > 0;
    }
    if (operator === '>=') {
        return comparison >= 0;
    }
    if (operator === '<') {
        return comparison < 0;
    }
    if (operator === '<=') {
        return comparison <= 0;
    }
    if (operator === '=' || operator === '') {
        return comparison === 0;
    }
    return false;
};
var matchesCaretRange = function (version, expected) {
    if (compareSemver(version, expected) < 0) {
        return false;
    }
    if (expected.major > 0) {
        return version.major === expected.major;
    }
    if (expected.minor > 0) {
        return version.major === 0 && version.minor === expected.minor;
    }
    return (version.major === 0 &&
        version.minor === 0 &&
        version.patch === expected.patch);
};
var matchesTildeRange = function (version, expected) {
    if (compareSemver(version, expected) < 0) {
        return false;
    }
    return version.major === expected.major && version.minor === expected.minor;
};
var matchesTerm = function (version, term) {
    var match = term.match(/^(>=|<=|>|<|=|\^|~)?\s*(\d+\.\d+\.\d+)$/);
    if (!match) {
        return false;
    }
    var operator = match[1] || '';
    var expected = parseSemver(match[2]);
    if (!expected) {
        return false;
    }
    if (operator === '^') {
        return matchesCaretRange(version, expected);
    }
    if (operator === '~') {
        return matchesTildeRange(version, expected);
    }
    return matchesComparator(version, operator, expected);
};
var matchesPragma = function (version, pragma) {
    var disjunctiveGroups = pragma
        .split('||')
        .map(function (group) { return group.trim(); })
        .filter(function (group) { return group.length > 0; });
    if (disjunctiveGroups.length === 0) {
        return false;
    }
    return disjunctiveGroups.some(function (group) {
        var terms = group.split(/\s+/).filter(function (term) { return term.length > 0; });
        if (terms.length === 0) {
            return false;
        }
        return terms.every(function (term) { return matchesTerm(version, term); });
    });
};
var getPragmas = function (sourceTexts) {
    return sourceTexts.flatMap(function (source) {
        var matches = stripComments(source).matchAll(/\bpragma\s+solidity\s+([^;]+);/g);
        return Array.from(matches, function (match) { return match[1].trim(); });
    });
};
var resolveAutoCompilerVersion = function (sourceTexts, releases) {
    var pragmas = getPragmas(sourceTexts);
    var parsedReleases = Object.entries(releases)
        .map(function (_a) {
        var version = _a[0], filename = _a[1];
        return ({
            version: version,
            filename: filename,
            parsed: parseSemver(version),
        });
    })
        .filter(function (entry) {
        return entry.parsed !== null;
    })
        .sort(function (a, b) { return compareSemver(b.parsed, a.parsed); });
    if (parsedReleases.length === 0) {
        throw new Error('No compiler releases are available');
    }
    if (pragmas.length === 0) {
        return "".concat(SOLC_BIN_BASE_URL).concat(parsedReleases[0].filename);
    }
    var matched = parsedReleases.find(function (entry) {
        return pragmas.every(function (pragma) { return matchesPragma(entry.parsed, pragma); });
    });
    if (!matched) {
        throw new Error("No Solidity compiler release matches pragmas: ".concat(pragmas.join(', ')));
    }
    return "".concat(SOLC_BIN_BASE_URL).concat(matched.filename);
};
var getCompilerVersionUrl = function (_a) {
    var version = _a.version, contractBody = _a.contractBody, sources = _a.sources;
    return __awaiter(void 0, void 0, void 0, function () {
        var versionsResponse, releases, sourceTexts;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    if (typeof version === 'string' && version.length > 0 && version !== 'auto') {
                        return [2 /*return*/, version];
                    }
                    return [4 /*yield*/, (0, exports.getCompilerVersions)()];
                case 1:
                    versionsResponse = (_b.sent());
                    releases = versionsResponse.releases;
                    if (!releases || typeof releases !== 'object') {
                        throw new Error('Unable to resolve compiler versions');
                    }
                    sourceTexts = typeof contractBody === 'string' ? [contractBody] : Object.values(sources || {});
                    return [2 /*return*/, resolveAutoCompilerVersion(sourceTexts, releases)];
            }
        });
    });
};
var getWorkerScriptUrl = function () {
    if (!workerScriptUrl) {
        workerScriptUrl = URL.createObjectURL(new Blob(["(".concat(browser_solidity_worker_1.browserSolidityCompiler, ")()")], {
            type: 'application/javascript',
        }));
    }
    return workerScriptUrl;
};
var getPooledWorker = function (key) {
    var existing = workerPools.get(key);
    if (existing) {
        return existing;
    }
    var worker = new Worker(getWorkerScriptUrl());
    var pooled = {
        worker: worker,
        pending: new Map(),
    };
    worker.addEventListener('message', function (_a) {
        var data = _a.data;
        var request = pooled.pending.get(data.id);
        if (!request) {
            return;
        }
        pooled.pending.delete(data.id);
        clearTimeout(request.timeoutId);
        if (data.error) {
            request.reject(new SolidityCompilerError(typeof data.error === 'string'
                ? data.error
                : data.error.message || 'Solidity compilation failed'));
        }
        else {
            request.resolve(data.result);
        }
    });
    worker.addEventListener('error', function (event) {
        pooled.pending.forEach(function (request) {
            clearTimeout(request.timeoutId);
            request.reject(new SolidityCompilerError(event.message || 'The Solidity compiler worker failed'));
        });
        pooled.pending.clear();
        workerPools.delete(key);
        worker.terminate();
    });
    workerPools.set(key, pooled);
    return pooled;
};
var requestWorker = function (poolKey, payload, timeoutMs) {
    var pooled = getPooledWorker(poolKey);
    var id = currentId++;
    return new Promise(function (resolve, reject) {
        var timeoutId = globalThis.setTimeout(function () {
            pooled.pending.delete(id);
            if (pooled.pending.size === 0) {
                workerPools.delete(poolKey);
                pooled.worker.terminate();
            }
            reject(new SolidityCompilerError("Solidity compiler request timed out after ".concat(timeoutMs, "ms")));
        }, timeoutMs);
        pooled.pending.set(id, { resolve: resolve, reject: reject, timeoutId: timeoutId });
        pooled.worker.postMessage(__assign({ id: id }, payload));
    });
};
var solidityCompiler = function (_a) {
    var version = _a.version, contractBody = _a.contractBody, sources = _a.sources, options = _a.options, _b = _a.timeoutMs, timeoutMs = _b === void 0 ? 300000 : _b;
    return __awaiter(void 0, void 0, void 0, function () {
        var input, resolvedVersion;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    if (typeof Worker === 'undefined') {
                        throw new SolidityCompilerError('Web Workers are not supported by this browser');
                    }
                    if ((typeof contractBody === 'undefined') ===
                        (typeof sources === 'undefined')) {
                        throw new TypeError('Provide either contractBody or sources, but not both');
                    }
                    if (timeoutMs <= 0) {
                        throw new RangeError('timeoutMs must be greater than zero');
                    }
                    input = (0, helpers_1.createCompileInput)((typeof contractBody === 'string' ? contractBody : sources), options);
                    return [4 /*yield*/, getCompilerVersionUrl({
                            version: version,
                            contractBody: contractBody,
                            sources: sources,
                        })];
                case 1:
                    resolvedVersion = _c.sent();
                    if (typeof resolvedVersion !== 'string' || resolvedVersion.length === 0) {
                        throw new TypeError('A compiler version URL is required');
                    }
                    return [2 /*return*/, requestWorker(resolvedVersion, { input: input, version: resolvedVersion }, timeoutMs)];
            }
        });
    });
};
exports.solidityCompiler = solidityCompiler;
var getCompilerVersions = function (timeoutMs) {
    if (timeoutMs === void 0) { timeoutMs = 30000; }
    return __awaiter(void 0, void 0, void 0, function () {
        return __generator(this, function (_a) {
            if (typeof Worker === 'undefined') {
                throw new SolidityCompilerError('Web Workers are not supported by this browser');
            }
            if (timeoutMs <= 0) {
                throw new RangeError('timeoutMs must be greater than zero');
            }
            if (!versionsPromise) {
                versionsPromise = requestWorker('compiler-versions', { input: 'fetch-compiler-versions' }, timeoutMs).catch(function (error) {
                    versionsPromise = undefined;
                    throw error;
                });
            }
            return [2 /*return*/, versionsPromise];
        });
    });
};
exports.getCompilerVersions = getCompilerVersions;
var disposeSolidityCompiler = function () {
    workerPools.forEach(function (_a) {
        var worker = _a.worker;
        return worker.terminate();
    });
    workerPools.clear();
    versionsPromise = undefined;
    if (workerScriptUrl) {
        URL.revokeObjectURL(workerScriptUrl);
        workerScriptUrl = undefined;
    }
};
exports.disposeSolidityCompiler = disposeSolidityCompiler;
//# sourceMappingURL=index.js.map