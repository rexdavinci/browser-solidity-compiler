"use strict";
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
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createCompileInput = void 0;
var createCompileInput = function (contractBodyOrSources, options) {
    if (options === void 0) { options = {}; }
    var sources;
    if (typeof contractBodyOrSources === 'string') {
        sources = { Compiled_Contracts: contractBodyOrSources };
    }
    else if (contractBodyOrSources &&
        typeof contractBodyOrSources === 'object' &&
        !Array.isArray(contractBodyOrSources) &&
        Object.values(contractBodyOrSources).every(function (source) { return typeof source === 'string'; })) {
        sources = contractBodyOrSources;
    }
    else {
        throw new TypeError('compiler input must be a string or a record of named source strings');
    }
    if (Object.keys(sources).length === 0) {
        throw new TypeError('at least one Solidity source is required');
    }
    var outputSelection = options.outputSelection, settings = __rest(options, ["outputSelection"]);
    return JSON.stringify({
        language: 'Solidity',
        sources: Object.fromEntries(Object.entries(sources).map(function (_a) {
            var name = _a[0], content = _a[1];
            return [name, { content: content }];
        })),
        settings: __assign(__assign({}, settings), { outputSelection: __assign(__assign({}, (typeof outputSelection === 'object' && outputSelection !== null
                ? outputSelection
                : {})), { '*': {
                    '*': ['*'],
                } }) }),
    });
};
exports.createCompileInput = createCompileInput;
//# sourceMappingURL=helpers.js.map