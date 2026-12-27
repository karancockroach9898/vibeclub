/**
 * Static guard against unbound identifier references in JSX/JS modules.
 *
 * Vite/Rollup do not fail on a bare identifier that is never imported (e.g.
 * using <House /> without importing House from lucide-react); it resolves as a
 * global at runtime and crashes React on render. Running this before `vite
 * build` turns that class of bug into a build-time error.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const ROOT = new URL('../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const GLOBALS = new Set([
  'AbortController', 'AbortSignal', 'Array', 'ArrayBuffer', 'atob', 'Audio', 'Blob',
  'Boolean', 'btoa', 'clearInterval', 'clearTimeout', 'console', 'CustomEvent',
  'Date', 'decodeURI', 'decodeURIComponent', 'document', 'encodeURI',
  'encodeURIComponent', 'Error', 'Event', 'EventTarget', 'fetch', 'File',
  'FileReader', 'FormData', 'Function', 'HTMLElement', 'HTMLVideoElement',
  'Image', 'Infinity', 'Intl', 'isFinite', 'isNaN', 'JSON', 'localStorage',
  'Map', 'Math', 'MediaDevices', 'MediaStream', 'navigator', 'Number', 'Object',
  'parseFloat', 'parseInt', 'performance', 'Promise', 'Proxy', 'RegExp',
  'RTCIceCandidate', 'RTCPeerConnection', 'RTCSessionDescription',
  'sessionStorage', 'Set', 'setInterval', 'setTimeout', 'String', 'Symbol',
  'Uint8Array', 'undefined', 'URL', 'URLSearchParams', 'WebSocket', 'window',
  'ErrorBoundary', 'React', 'ReactDOM', 'Node', 'SVGElement', 'TextEncoder',
  'TextDecoder', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver',
  'MutationObserver', 'IntersectionObserver', 'matchMedia', 'structuredClone',
  'alert', 'confirm', 'prompt', 'close', 'focus', 'open', 'postMessage', 'scrollTo',
]);

function collectFiles(dir) {
  const result = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...collectFiles(full));
    else if (/\.(js|jsx)$/.test(entry.name)) result.push(full);
  }
  return result;
}

const problems = [];
for (const file of collectFiles(ROOT)) {
  const code = readFileSync(file, 'utf8');
  let ast;
  try {
    ast = parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
  } catch (err) {
    problems.push(`${relative(ROOT, file)}: parse error: ${err.message}`);
    continue;
  }
  traverse(ast, {
    ReferencedIdentifier(path) {
      const name = path.node.name;
      // Babel's hasGlobal() includes every unresolved reference, so rely on
      // hasBinding() plus an explicit allowlist of real runtime globals.
      if (path.scope.hasBinding(name) || GLOBALS.has(name)) return;
      if (name[0] === name[0].toLowerCase()) return; // JSX intrinsic / local DOM names
      problems.push(`${relative(ROOT, file).split(sep).join('/')}:${path.node.loc?.start.line ?? '?'} — "${name}" is not imported or declared`);
    },
  });
}

if (problems.length) {
  console.error(`Found ${problems.length} unbound identifier reference(s):`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log('Undefined reference check passed.');
