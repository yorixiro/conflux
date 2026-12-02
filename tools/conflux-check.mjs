import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const filesFrom = (...args) => git(...args).split('\0').filter(Boolean);
const flags = process.argv.slice(2);
let base = flags.find(arg => !arg.startsWith('--')) || 'HEAD';
if (/^0+$/.test(base)) base = 'HEAD^';
if (!/^[\w./^~-]+$/.test(base) || base.startsWith('-')) throw new Error('Invalid base ref');
try { git('rev-parse', '--verify', base + '^{commit}'); }
catch { base = 'HEAD^'; }
const paths = [...new Set([
  ...filesFrom('diff', '--name-only', '-z', base, '--'),
  ...filesFrom('ls-files', '--others', '--exclude-standard', '-z')
])];
const ignored = path => /(^|\/)(dist|node_modules|server-dist|workers|android|ios|public)\//.test(path) || /\.gen\./.test(path);
const source = paths.filter(p => !ignored(p) && /^(src|server|tools)\//.test(p) && /\.(tsx?|jsx?|mjs|css)$/.test(p));
const existing = source.filter(p => existsSync(p));
const ts = existing.filter(p => /\.tsx?$/.test(p));
const configChanged = paths.some(p => /^(package(?:-lock)?\.json|eslint\.config\.js|tsconfig[^/]*\.json|vite\.config\.[^/]+|tools\/conflux-check\.mjs|\.github\/workflows\/quality\.yml)$/.test(p));
let failed = false;

function run(command, args) {
  try { execFileSync(command, args, { stdio: 'inherit' }); }
  catch { failed = true; }
}
function limit(path) {
  if (/\.test\.|\.spec\./.test(path)) return 600;
  if (/\.css$/.test(path) || /\/pages\/|\/adapters?\//.test(path)) return 500;
  if (/\/stores\/|\/types\//.test(path)) return 400;
  if (/\/hooks\/|\/utils\/|\/components\//.test(path)) return 300;
  return 600;
}

console.log('Changed source files:', source.length);
for (const path of existing) {
  const lines = readFileSync(path, 'utf8').split(/\r?\n/).length;
  const max = limit(path);
  if (lines > max) console.log('Size warning:', path, lines + '/' + max);
}

if (ts.length) {
  const { ESLint } = await import('eslint');
  const results = await new ESLint().lintFiles(ts);
  let errors = 0, warnings = 0;
  for (const result of results) {
    errors += result.errorCount;
    warnings += result.warningCount;
  }
  const diagnostics = results.flatMap(r => r.messages.map(m => ({ ...m, file: relative(process.cwd(), r.filePath) })));
  diagnostics.sort((a, b) => b.severity - a.severity);
  for (const m of diagnostics.slice(0, 40)) console.log(m.file + ':' + (m.line || 1), m.severity === 2 ? 'error' : 'warning', m.message, m.ruleId || '');
  if (diagnostics.length > 40) console.log('Additional diagnostics:', diagnostics.length - 40);
  console.log('ESLint:', errors, 'errors,', warnings, 'warnings');
  failed ||= errors > 0;
}
if (source.some(p => /\.[cm]?[jt]sx?$/.test(p)) || configChanged) run('npm', ['run', 'typecheck']);

if (flags.includes('--duplicates') && source.some(p => p.startsWith('src/'))) {
  const out = mkdtempSync(join(tmpdir(), 'conflux-cpd-'));
  try {
    execFileSync('npm', ['exec', '--yes', '--package=jscpd@4.3.0', '--', 'jscpd', 'src', '--pattern', '**/*.{ts,tsx,js,jsx,css}', '--ignore', '**/*.test.*,**/*.spec.*,**/*.gen.*', '--min-lines', '12', '--min-tokens', '100', '--reporters', 'json', '--output', out], { stdio: 'pipe', maxBuffer: 4 * 1024 * 1024 });
    const report = JSON.parse(readFileSync(join(out, 'jscpd-report.json'), 'utf8'));
    const changed = new Set(existing.map(p => resolve(p)));
    const touched = file => changed.has(resolve(file.name)) || changed.has(resolve('src', file.name));
    const clones = report.duplicates.filter(d => touched(d.firstFile) || touched(d.secondFile));
    console.log('Duplicate block warnings touching changed files:', clones.length);
    for (const d of clones.slice(0, 15)) console.log(d.firstFile.name + ':' + d.firstFile.start, '~', d.secondFile.name + ':' + d.secondFile.start);
  } catch (error) {
    console.error('Duplicate scan unavailable:', error.stderr?.toString().slice(-2000) || error.message);
    failed = true;
  } finally { rmSync(out, { recursive: true, force: true }); }
}
if (!source.length && !configChanged) console.log('No source or configuration changes.');
process.exitCode = failed ? 1 : 0;
