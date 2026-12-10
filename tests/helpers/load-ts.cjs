const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Execute the real TypeScript modules with only external services replaced.
exports.loader = function loader(mocks = {}) {
  const cache = new Map();
  function load(file) {
    const absolute = path.resolve(file);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const loaded = { exports: {} };
    cache.set(absolute, loaded);
    const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const requireLocal = (name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (/\.(css|scss)$/.test(name)) return { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) };
      if (name.startsWith('@/') || name.startsWith('.')) {
        const base = name.startsWith('@/') ? path.resolve('src', name.slice(2)) : path.resolve(path.dirname(absolute), name);
        if (base.endsWith('.json')) return require(base);
        const target = [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')].find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
        if (!target) throw new Error(`Cannot resolve ${name} from ${absolute}`);
        return load(target);
      }
      return require(name);
    };
    new Function('require', 'module', 'exports', code)(requireLocal, loaded, loaded.exports);
    return loaded.exports;
  }
  return load;
};
