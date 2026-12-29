#!/usr/bin/env node
/**
 * KINETIC · 律动 — Zero-Dependency Standalone HTML Bundler
 *
 * Reads index.html, inlines manifest.json + all CSS design system stylesheets,
 * discovers the full ES module graph from ./src/app.js, compiles each module
 * into a collision-free scoped registry (__define / __require / __export),
 * syntax-verifies the bundle with Node's vm.Script, and writes:
 *   /home/antigravity/fitness-app/dist/kinetic_fitness_app.html
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const INDEX_PATH = path.join(ROOT_DIR, 'index.html');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const OUT_PATH = path.join(DIST_DIR, 'kinetic_fitness_app.html');

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'throw',
  'case',
  'typeof',
  'void',
  'delete',
  'in',
  'instanceof',
  'new',
  'of',
  'await',
  'yield',
  'else',
  'do',
  'export',
  'default',
]);

const REGEX_PRECEDING_PUNCT = new Set([
  '(',
  '[',
  '{',
  ',',
  ';',
  ':',
  '?',
  '=',
  '!',
  '&',
  '|',
  '^',
  '~',
  '+',
  '-',
  '*',
  '/',
  '%',
  '<',
  '>',
  '=>',
]);

function isIdentStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$';
}

function isIdentPart(ch) {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

function isWhitespace(ch) {
  return ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n' || ch === '\f' || ch === '\v';
}

/**
 * Tokenizes JavaScript source accurately enough to skip comments, strings,
 * nested template literals, and regex literals, while tracking brace depth.
 */
function tokenizeJS(code) {
  const tokens = [];
  const len = code.length;
  let i = 0;
  let braceDepth = 0;
  const templateBraceStack = [];

  const getPrevSigToken = () => {
    for (let k = tokens.length - 1; k >= 0; k--) {
      if (tokens[k].type !== 'comment') return tokens[k];
    }
    return null;
  };

  const canStartRegex = () => {
    const prev = getPrevSigToken();
    if (!prev) return true;
    if (prev.type === 'ident') return REGEX_PRECEDING_KEYWORDS.has(prev.value);
    if (prev.type === 'punct') return REGEX_PRECEDING_PUNCT.has(prev.value);
    return false;
  };

  const readTemplateChunk = (startIdx) => {
    let p = startIdx;
    while (p < len) {
      const ch = code[p];
      if (ch === '\\') {
        p += 2;
        continue;
      }
      if (ch === '`') {
        p += 1;
        tokens.push({ type: 'template', start: startIdx, end: p, value: code.slice(startIdx, p), depth: braceDepth });
        return p;
      }
      if (ch === '$' && code[p + 1] === '{') {
        p += 2;
        tokens.push({ type: 'template_head', start: startIdx, end: p, value: code.slice(startIdx, p), depth: braceDepth });
        templateBraceStack.push(braceDepth);
        braceDepth += 1;
        return p;
      }
      p += 1;
    }
    tokens.push({ type: 'template', start: startIdx, end: p, value: code.slice(startIdx, p), depth: braceDepth });
    return p;
  };

  while (i < len) {
    const ch = code[i];

    // Whitespace
    if (isWhitespace(ch)) {
      i += 1;
      continue;
    }

    // Line comment
    if (ch === '/' && code[i + 1] === '/') {
      const start = i;
      i += 2;
      while (i < len && code[i] !== '\n') i += 1;
      tokens.push({ type: 'comment', start, end: i, value: code.slice(start, i), depth: braceDepth });
      continue;
    }

    // Block comment
    if (ch === '/' && code[i + 1] === '*') {
      const start = i;
      i += 2;
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) i += 1;
      i = Math.min(len, i + 2);
      tokens.push({ type: 'comment', start, end: i, value: code.slice(start, i), depth: braceDepth });
      continue;
    }

    // Strings
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      const start = i;
      i += 1;
      while (i < len) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      tokens.push({ type: 'string', start, end: i, value: code.slice(start, i), depth: braceDepth });
      continue;
    }

    // Template literal start
    if (ch === '`') {
      i = readTemplateChunk(i + 1);
      continue;
    }

    // Regex literal
    if (ch === '/' && canStartRegex()) {
      const start = i;
      i += 1;
      let inClass = false;
      while (i < len) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === '[') {
          inClass = true;
          i += 1;
          continue;
        }
        if (code[i] === ']') {
          inClass = false;
          i += 1;
          continue;
        }
        if (code[i] === '/' && !inClass) {
          i += 1;
          while (i < len && isIdentStart(code[i])) i += 1;
          break;
        }
        if (code[i] === '\n') break;
        i += 1;
      }
      tokens.push({ type: 'regex', start, end: i, value: code.slice(start, i), depth: braceDepth });
      continue;
    }

    // Identifier / Keyword
    if (isIdentStart(ch)) {
      const start = i;
      i += 1;
      while (i < len && isIdentPart(code[i])) i += 1;
      tokens.push({ type: 'ident', start, end: i, value: code.slice(start, i), depth: braceDepth });
      continue;
    }

    // Number
    if (ch >= '0' && ch <= '9') {
      const start = i;
      i += 1;
      while (i < len && (isIdentPart(code[i]) || code[i] === '.')) i += 1;
      tokens.push({ type: 'number', start, end: i, value: code.slice(start, i), depth: braceDepth });
      continue;
    }

    // Braces (including template expression closing brace)
    if (ch === '{') {
      tokens.push({ type: 'punct', start: i, end: i + 1, value: '{', depth: braceDepth });
      braceDepth += 1;
      i += 1;
      continue;
    }

    if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      if (templateBraceStack.length > 0 && templateBraceStack[templateBraceStack.length - 1] === braceDepth) {
        templateBraceStack.pop();
        i = readTemplateChunk(i + 1);
        continue;
      }
      tokens.push({ type: 'punct', start: i, end: i + 1, value: '}', depth: braceDepth });
      i += 1;
      continue;
    }

    // Multi-char punctuators relevant to regex heuristic
    const two = code.slice(i, i + 2);
    if (two === '=>' || two === '++' || two === '--') {
      tokens.push({ type: 'punct', start: i, end: i + 2, value: two, depth: braceDepth });
      i += 2;
      continue;
    }

    tokens.push({ type: 'punct', start: i, end: i + 1, value: ch, depth: braceDepth });
    i += 1;
  }

  return tokens.filter((t) => t.type !== 'comment');
}

function unquoteString(strToken) {
  const raw = strToken.value;
  return raw.slice(1, -1);
}

function toPosixModuleId(absPath) {
  return path.relative(ROOT_DIR, absPath).split(path.sep).join('/');
}

function resolveRelativeImport(fromAbsPath, specifier) {
  if (!specifier.startsWith('.')) {
    throw new Error(`Unsupported bare/external import "${specifier}" in ${toPosixModuleId(fromAbsPath)}`);
  }
  const resolved = path.resolve(path.dirname(fromAbsPath), specifier);
  if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
    return resolved;
  }
  if (fs.existsSync(`${resolved}.js`)) {
    return `${resolved}.js`;
  }
  throw new Error(`Cannot resolve import "${specifier}" from ${toPosixModuleId(fromAbsPath)}`);
}

/**
 * Extracts all variable binding identifiers from a `const`/`let`/`var` declaration
 * starting at token index `startIdx` (pointing to the first binding token after const/let/var).
 */
function extractDeclaredBindings(tokens, startIdx) {
  const names = [];
  let idx = startIdx;

  const parseBindingPattern = () => {
    const tok = tokens[idx];
    if (!tok) return;

    if (tok.type === 'ident') {
      names.push(tok.value);
      idx += 1;
      return;
    }

    if (tok.type === 'punct' && tok.value === '{') {
      idx += 1;
      while (idx < tokens.length && !(tokens[idx].type === 'punct' && tokens[idx].value === '}')) {
        if (tokens[idx].type === 'punct' && tokens[idx].value === '.') {
          // ...rest
          while (idx < tokens.length && tokens[idx].type === 'punct' && tokens[idx].value === '.') idx += 1;
          parseBindingPattern();
        } else if (tokens[idx].type === 'ident' || tokens[idx].type === 'string' || tokens[idx].type === 'number') {
          const propTok = tokens[idx];
          idx += 1;
          if (tokens[idx]?.type === 'punct' && tokens[idx].value === ':') {
            idx += 1;
            parseBindingPattern();
          } else if (propTok.type === 'ident') {
            names.push(propTok.value);
          }
          // Skip default initializer `= expr`
          if (tokens[idx]?.type === 'punct' && tokens[idx].value === '=') {
            idx += 1;
            skipExpressionUntil(['}', ',']);
          }
        } else {
          idx += 1;
        }
        if (tokens[idx]?.type === 'punct' && tokens[idx].value === ',') idx += 1;
      }
      if (tokens[idx]?.type === 'punct' && tokens[idx].value === '}') idx += 1;
      return;
    }

    if (tok.type === 'punct' && tok.value === '[') {
      idx += 1;
      while (idx < tokens.length && !(tokens[idx].type === 'punct' && tokens[idx].value === ']')) {
        if (tokens[idx].type === 'punct' && tokens[idx].value === ',') {
          idx += 1;
          continue;
        }
        if (tokens[idx].type === 'punct' && tokens[idx].value === '.') {
          while (idx < tokens.length && tokens[idx].type === 'punct' && tokens[idx].value === '.') idx += 1;
        }
        parseBindingPattern();
        if (tokens[idx]?.type === 'punct' && tokens[idx].value === '=') {
          idx += 1;
          skipExpressionUntil([']', ',']);
        }
        if (tokens[idx]?.type === 'punct' && tokens[idx].value === ',') idx += 1;
      }
      if (tokens[idx]?.type === 'punct' && tokens[idx].value === ']') idx += 1;
    }
  };

  const skipExpressionUntil = (stopPuncts) => {
    let paren = 0;
    let bracket = 0;
    let brace = 0;
    while (idx < tokens.length) {
      const t = tokens[idx];
      if (paren === 0 && bracket === 0 && brace === 0) {
        if (t.type === 'punct' && (stopPuncts.includes(t.value) || t.value === ';')) {
          return;
        }
      }
      if (t.type === 'punct') {
        if (t.value === '(') paren += 1;
        else if (t.value === ')') paren = Math.max(0, paren - 1);
        else if (t.value === '[') bracket += 1;
        else if (t.value === ']') bracket = Math.max(0, bracket - 1);
        else if (t.value === '{') brace += 1;
        else if (t.value === '}') brace = Math.max(0, brace - 1);
      }
      idx += 1;
    }
  };

  while (idx < tokens.length) {
    parseBindingPattern();
    if (tokens[idx]?.type === 'punct' && tokens[idx].value === '=') {
      idx += 1;
      skipExpressionUntil([',', ';']);
    }
    if (tokens[idx]?.type === 'punct' && tokens[idx].value === ',') {
      idx += 1;
      continue;
    }
    break;
  }

  return names;
}

/**
 * Transforms an ES module into a scoped registry factory body and collects its dependencies.
 */
function transformModule(absPath) {
  const code = fs.readFileSync(absPath, 'utf8');
  const tokens = tokenizeJS(code);
  const deps = [];
  const replacements = []; // { start, end, text }
  const liveExports = new Map(); // exportedName -> localExpr
  let tempCounter = 0;

  const isStatementStart = (i) => {
    const tok = tokens[i];
    if (!tok || tok.depth !== 0) return false;
    if (i === 0) return true;
    const prev = tokens[i - 1];
    // Not a property access like `obj.import` or `obj.export`
    if (prev.type === 'punct' && prev.value === '.') return false;
    if (prev.type === 'punct' && (prev.value === ';' || prev.value === '}')) return true;
    // ASI: check if there's a newline between previous token and this token
    return code.slice(prev.end, tok.start).includes('\n');
  };

  const parseNamedSpecifiers = (startBraceIdx) => {
    // Expects tokens[startBraceIdx] to be '{'
    const items = [];
    let j = startBraceIdx + 1;
    while (j < tokens.length && !(tokens[j].type === 'punct' && tokens[j].value === '}')) {
      const first = tokens[j];
      if (!first) break;
      if (first.type === 'punct' && first.value === ',') {
        j += 1;
        continue;
      }
      const imported = first.type === 'string' ? unquoteString(first) : first.value;
      let local = imported;
      j += 1;
      if (tokens[j]?.type === 'ident' && tokens[j].value === 'as') {
        j += 1;
        local = tokens[j].type === 'string' ? unquoteString(tokens[j]) : tokens[j].value;
        j += 1;
      }
      items.push({ imported, local });
      if (tokens[j]?.type === 'punct' && tokens[j].value === ',') j += 1;
    }
    return { items, endIdx: j }; // endIdx points to '}'
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type !== 'ident' || tok.depth !== 0) continue;

    // ── IMPORT STATEMENTS ───────────────────────────────────────────────────
    if (tok.value === 'import' && isStatementStart(i)) {
      // Skip dynamic import(...) or import.meta
      const next = tokens[i + 1];
      if (!next || (next.type === 'punct' && (next.value === '(' || next.value === '.'))) {
        continue;
      }

      const stmtStart = tok.start;

      // Side-effect import: import './foo.js';
      if (next.type === 'string') {
        const depAbs = resolveRelativeImport(absPath, unquoteString(next));
        const depId = toPosixModuleId(depAbs);
        deps.push(depAbs);
        let endTokIdx = i + 1;
        if (tokens[endTokIdx + 1]?.type === 'punct' && tokens[endTokIdx + 1].value === ';') {
          endTokIdx += 1;
        }
        replacements.push({
          start: stmtStart,
          end: tokens[endTokIdx].end,
          text: `__require(${JSON.stringify(depId)});`,
        });
        i = endTokIdx;
        continue;
      }

      // Clause import: default, namespace, named, or combinations
      let j = i + 1;
      let defaultName = null;
      let namespaceName = null;
      let namedItems = [];

      if (tokens[j]?.type === 'ident') {
        defaultName = tokens[j].value;
        j += 1;
        if (tokens[j]?.type === 'punct' && tokens[j].value === ',') j += 1;
      }

      if (tokens[j]?.type === 'punct' && tokens[j].value === '*') {
        // * as ns
        j += 1; // skip *
        if (tokens[j]?.type === 'ident' && tokens[j].value === 'as') j += 1;
        namespaceName = tokens[j].value;
        j += 1;
      } else if (tokens[j]?.type === 'punct' && tokens[j].value === '{') {
        const parsed = parseNamedSpecifiers(j);
        namedItems = parsed.items;
        j = parsed.endIdx + 1;
      }

      // Expect `from 'specifier'`
      if (tokens[j]?.type === 'ident' && tokens[j].value === 'from') {
        j += 1;
      }
      const specTok = tokens[j];
      if (!specTok || specTok.type !== 'string') {
        throw new Error(`Malformed import statement in ${toPosixModuleId(absPath)}`);
      }
      const depAbs = resolveRelativeImport(absPath, unquoteString(specTok));
      const depId = toPosixModuleId(depAbs);
      deps.push(depAbs);

      let endTokIdx = j;
      if (tokens[endTokIdx + 1]?.type === 'punct' && tokens[endTokIdx + 1].value === ';') {
        endTokIdx += 1;
      }

      const lines = [];
      if (namespaceName && !defaultName && namedItems.length === 0) {
        lines.push(`const ${namespaceName} = __require(${JSON.stringify(depId)});`);
      } else if (defaultName && !namespaceName && namedItems.length === 0) {
        lines.push(`const ${defaultName} = __require(${JSON.stringify(depId)}).default;`);
      } else if (!defaultName && !namespaceName && namedItems.length > 0) {
        const destructured = namedItems
          .map(({ imported, local }) => (imported === local ? imported : `${imported}: ${local}`))
          .join(', ');
        lines.push(`const { ${destructured} } = __require(${JSON.stringify(depId)});`);
      } else {
        const tmp = `__mod_${tempCounter++}`;
        lines.push(`const ${tmp} = __require(${JSON.stringify(depId)});`);
        if (namespaceName) lines.push(`const ${namespaceName} = ${tmp};`);
        if (defaultName) lines.push(`const ${defaultName} = ${tmp}.default;`);
        if (namedItems.length > 0) {
          const destructured = namedItems
            .map(({ imported, local }) => (imported === local ? imported : `${imported}: ${local}`))
            .join(', ');
          lines.push(`const { ${destructured} } = ${tmp};`);
        }
      }

      replacements.push({
        start: stmtStart,
        end: tokens[endTokIdx].end,
        text: lines.join(' '),
      });
      i = endTokIdx;
      continue;
    }

    // ── EXPORT STATEMENTS ───────────────────────────────────────────────────
    if (tok.value === 'export' && isStatementStart(i)) {
      const next = tokens[i + 1];
      if (!next) continue;

      // 1. export default ...
      if (next.type === 'ident' && next.value === 'default') {
        const afterDefault = tokens[i + 2];
        const afterAfter = tokens[i + 3];

        // export default async function Name(...)
        if (
          afterDefault?.type === 'ident' &&
          afterDefault.value === 'async' &&
          afterAfter?.type === 'ident' &&
          afterAfter.value === 'function' &&
          tokens[i + 4]?.type === 'ident'
        ) {
          const fnName = tokens[i + 4].value;
          liveExports.set('default', fnName);
          replacements.push({ start: tok.start, end: afterDefault.start, text: '' });
          i += 4;
          continue;
        }

        // export default function Name(...) or export default class Name
        if (
          afterDefault?.type === 'ident' &&
          (afterDefault.value === 'function' || afterDefault.value === 'class') &&
          afterAfter?.type === 'ident'
        ) {
          const declName = afterAfter.value;
          liveExports.set('default', declName);
          replacements.push({ start: tok.start, end: afterDefault.start, text: '' });
          i += 3;
          continue;
        }

        // Anonymous expression / arrow / object / function()
        replacements.push({
          start: tok.start,
          end: next.end,
          text: '__exports.default =',
        });
        i += 1;
        continue;
      }

      // 2. export async function Name(...)
      if (
        next.type === 'ident' &&
        next.value === 'async' &&
        tokens[i + 2]?.type === 'ident' &&
        tokens[i + 2].value === 'function' &&
        tokens[i + 3]?.type === 'ident'
      ) {
        const fnName = tokens[i + 3].value;
        liveExports.set(fnName, fnName);
        replacements.push({ start: tok.start, end: next.start, text: '' });
        i += 3;
        continue;
      }

      // 3. export function Name(...) / export function* Name(...) / export class Name
      if (next.type === 'ident' && (next.value === 'function' || next.value === 'class')) {
        let nameIdx = i + 2;
        if (tokens[nameIdx]?.type === 'punct' && tokens[nameIdx].value === '*') nameIdx += 1;
        const nameTok = tokens[nameIdx];
        if (nameTok?.type === 'ident') {
          liveExports.set(nameTok.value, nameTok.value);
          replacements.push({ start: tok.start, end: next.start, text: '' });
          i = nameIdx;
          continue;
        }
      }

      // 4. export const / let / var ...
      if (next.type === 'ident' && (next.value === 'const' || next.value === 'let' || next.value === 'var')) {
        const declared = extractDeclaredBindings(tokens, i + 2);
        for (const name of declared) {
          liveExports.set(name, name);
        }
        replacements.push({ start: tok.start, end: next.start, text: '' });
        i += 1;
        continue;
      }

      // 5. export * [as ns] from './mod.js';
      if (next.type === 'punct' && next.value === '*') {
        let j = i + 2;
        let nsAlias = null;
        if (tokens[j]?.type === 'ident' && tokens[j].value === 'as') {
          nsAlias = tokens[j + 1].value;
          j += 2;
        }
        if (tokens[j]?.type === 'ident' && tokens[j].value === 'from') j += 1;
        const specTok = tokens[j];
        const depAbs = resolveRelativeImport(absPath, unquoteString(specTok));
        const depId = toPosixModuleId(depAbs);
        deps.push(depAbs);

        let endTokIdx = j;
        if (tokens[endTokIdx + 1]?.type === 'punct' && tokens[endTokIdx + 1].value === ';') {
          endTokIdx += 1;
        }

        const outText = nsAlias
          ? `__exports[${JSON.stringify(nsAlias)}] = __require(${JSON.stringify(depId)});`
          : `Object.assign(__exports, __require(${JSON.stringify(depId)}));`;

        replacements.push({ start: tok.start, end: tokens[endTokIdx].end, text: outText });
        i = endTokIdx;
        continue;
      }

      // 6. export { a, b as c } [from './mod.js'];
      if (next.type === 'punct' && next.value === '{') {
        const parsed = parseNamedSpecifiers(i + 1);
        let j = parsed.endIdx + 1;

        if (tokens[j]?.type === 'ident' && tokens[j].value === 'from') {
          j += 1;
          const specTok = tokens[j];
          const depAbs = resolveRelativeImport(absPath, unquoteString(specTok));
          const depId = toPosixModuleId(depAbs);
          deps.push(depAbs);

          let endTokIdx = j;
          if (tokens[endTokIdx + 1]?.type === 'punct' && tokens[endTokIdx + 1].value === ';') {
            endTokIdx += 1;
          }

          const tmp = `__reexp_${tempCounter++}`;
          const getterEntries = parsed.items
            .map(({ imported, local }) => `${JSON.stringify(local)}: () => ${tmp}[${JSON.stringify(imported)}]`)
            .join(', ');

          replacements.push({
            start: tok.start,
            end: tokens[endTokIdx].end,
            text: `const ${tmp} = __require(${JSON.stringify(depId)}); __export(__exports, { ${getterEntries} });`,
          });
          i = endTokIdx;
          continue;
        }

        let endTokIdx = parsed.endIdx;
        if (tokens[endTokIdx + 1]?.type === 'punct' && tokens[endTokIdx + 1].value === ';') {
          endTokIdx += 1;
        }

        for (const { imported: localName, local: exportedName } of parsed.items) {
          liveExports.set(exportedName, localName);
        }

        replacements.push({ start: tok.start, end: tokens[endTokIdx].end, text: '' });
        i = endTokIdx;
        continue;
      }
    }
  }

  // Apply replacements from end to start so offsets stay exact
  let transformed = code;
  for (let r = replacements.length - 1; r >= 0; r--) {
    const { start, end, text } = replacements[r];
    transformed = transformed.slice(0, start) + text + transformed.slice(end);
  }

  // Register live getters at top of module factory (safe with hoisted functions & const TDZ)
  let exportPreamble = '';
  if (liveExports.size > 0) {
    const entries = Array.from(liveExports.entries())
      .map(([expName, localName]) => `${JSON.stringify(expName)}: () => ${localName}`)
      .join(', ');
    exportPreamble = `__export(__exports, { ${entries} });\n`;
  }

  return {
    id: toPosixModuleId(absPath),
    deps,
    body: `${exportPreamble}${transformed}`,
  };
}

function collectModuleGraph(entryAbsPath) {
  const visited = new Set();
  const ordered = [];

  function visit(absPath) {
    const normalized = path.resolve(absPath);
    if (visited.has(normalized)) return;
    visited.add(normalized);

    const mod = transformModule(normalized);
    for (const dep of mod.deps) {
      visit(dep);
    }
    ordered.push(mod);
  }

  visit(entryAbsPath);
  return ordered;
}

function buildBundleJS(modules, entryId) {
  const registryRuntime = `(function () {
  'use strict';
  const __factories = Object.create(null);
  const __cache = Object.create(null);

  function __export(target, getters) {
    for (const key in getters) {
      if (Object.prototype.hasOwnProperty.call(getters, key)) {
        Object.defineProperty(target, key, {
          enumerable: true,
          configurable: true,
          get: getters[key],
        });
      }
    }
  }

  function __define(id, factory) {
    __factories[id] = factory;
  }

  function __require(id) {
    if (__cache[id]) return __cache[id].exports;
    const factory = __factories[id];
    if (!factory) {
      throw new Error('[KINETIC bundle] Unknown module: ' + id);
    }
    const mod = { exports: {} };
    __cache[id] = mod;
    factory(__require, mod.exports, __export);
    return mod.exports;
  }
`;

  const moduleBlocks = modules.map(
    (mod) => `
  // ── Module: ${mod.id} ─────────────────────────────────────────────────────
  __define(${JSON.stringify(mod.id)}, function (__require, __exports, __export) {
${mod.body}
  });`
  );

  return `${registryRuntime}${moduleBlocks.join('\n')}\n\n  __require(${JSON.stringify(entryId)});\n})();\n`;
}

function escapeForHtmlScript(js) {
  return js.replace(/<\/script/gi, '<\\/script');
}

function escapeForHtmlStyle(css) {
  return css.replace(/<\/style/gi, '<\\/style');
}

function run() {
  if (!fs.existsSync(INDEX_PATH)) {
    throw new Error(`Missing index.html at ${INDEX_PATH}`);
  }

  let html = fs.readFileSync(INDEX_PATH, 'utf8');

  // File previews must not wait for remote stylesheets when offline.
  html = html.replace(/\s*<link\s+[^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>/g, '');

  // 1. Inline manifest.json as a data URI so standalone HTML has zero broken relative fetches
  const manifestPath = path.join(ROOT_DIR, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    const manifestJson = JSON.stringify(JSON.parse(fs.readFileSync(manifestPath, 'utf8')));
    const manifestDataUri = `data:application/manifest+json;charset=utf-8,${encodeURIComponent(manifestJson)}`;
    html = html.replace(
      /<link\s+rel=["']manifest["']\s+href=["'][^"']+["']\s*\/?>/i,
      `<link rel="manifest" href="${manifestDataUri}" />`
    );
  }

  // 2. Inline all local CSS stylesheets referenced by <link rel="stylesheet" href="./...">
  const inlinedCssFiles = [];
  html = html.replace(
    /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["'](\.[^"']+)["'][^>]*\/?>/gi,
    (match, href) => {
      const cssPath = path.resolve(ROOT_DIR, href);
      if (!fs.existsSync(cssPath)) {
        throw new Error(`Referenced stylesheet not found: ${href}`);
      }
      const cssContent = escapeForHtmlStyle(fs.readFileSync(cssPath, 'utf8'));
      inlinedCssFiles.push(toPosixModuleId(cssPath));
      return `<style data-source="${toPosixModuleId(cssPath)}">\n${cssContent}\n</style>`;
    }
  );

  // 3. Discover and bundle the ES module graph starting from <script type="module" src="./src/app.js">
  const entryMatch = html.match(/<script\s+type=["']module["']\s+src=["'](\.[^"']+)["'][^>]*><\/script>/i);
  if (!entryMatch) {
    throw new Error('Could not find <script type="module" src="./..."> in index.html');
  }

  const entryHref = entryMatch[1];
  const entryAbsPath = path.resolve(ROOT_DIR, entryHref);
  const entryId = toPosixModuleId(entryAbsPath);

  const modules = collectModuleGraph(entryAbsPath);
  const bundledJs = buildBundleJS(modules, entryId);

  // 4. Syntax-verify the complete generated JS bundle before writing output
  try {
    new vm.Script(bundledJs, { filename: 'kinetic_bundle.js' });
  } catch (err) {
    throw new Error(`Generated JS bundle failed syntax check: ${err.message}`);
  }

  // Replace module script tag with inline self-contained bundle
  const safeInlineScript = `<script>\n${escapeForHtmlScript(bundledJs)}\n</script>`;
  html = html.replace(entryMatch[0], () => safeInlineScript);

  fs.mkdirSync(DIST_DIR, { recursive: true });
  fs.writeFileSync(OUT_PATH, html, 'utf8');

  const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`[KINETIC bundle] Built standalone HTML successfully!`);
  console.log(`  - Output:   ${OUT_PATH} (${sizeKb} KB)`);
  console.log(`  - CSS (${inlinedCssFiles.length}):  ${inlinedCssFiles.join(', ')}`);
  console.log(`  - JS  (${modules.length}):  ${modules.map((m) => m.id).join(', ')}`);
}

run();
