// Enforces the import rules in docs/ARCHITECTURE.md §3 so parallel streams can't couple modules by accident.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src');

/** Which internal modules each module may import, and which packages. `app` and `tests` are exempt. */
const RULES: Record<string, { internal: string[]; packages: string[] }> = {
  model: { internal: [], packages: ['nanoid'] },
  theory: { internal: ['model'], packages: ['tonal'] },
  engine: { internal: ['model', 'theory'], packages: ['tone'] },
  store: { internal: ['model', 'theory'], packages: ['zustand', 'immer'] },
  // fake-indexeddb is the test double for IndexedDB (PLAN.md stream E: tests against it).
  persistence: { internal: ['model'], packages: ['idb-keyval', 'fake-indexeddb'] },
  io: { internal: ['model', 'theory', 'engine'], packages: ['@tonejs/midi'] },
  input: { internal: ['model', 'store', 'engine'], packages: [] },
  // UI features reach the engine only through `ui/common` hooks, and never each other.
  'ui/common': { internal: ['model', 'store', 'theory', 'engine'], packages: ['react'] },
  // ui/shell may also use `io`: the Export menu is the only UI that triggers file output (D-0xx, stream F).
  'ui/shell': { internal: ['model', 'store', 'theory', 'io', 'ui/common'], packages: ['react'] },
  'ui/tracks': { internal: ['model', 'store', 'theory', 'ui/common'], packages: ['react'] },
  'ui/chords': { internal: ['model', 'store', 'theory', 'ui/common'], packages: ['react'] },
  'ui/pianoroll': { internal: ['model', 'store', 'theory', 'ui/common'], packages: ['react'] },
  'ui/sketchbook': { internal: ['model', 'store', 'theory', 'ui/common'], packages: ['react'] },
};

/** Packages that exactly one module may use (besides `app`). */
const EXCLUSIVE: Record<string, string> = {
  tone: 'engine',
  tonal: 'theory',
  'idb-keyval': 'persistence',
  '@tonejs/midi': 'io',
  zustand: 'store',
};

interface Import {
  file: string;
  from: string; // module of the importing file
  spec: string; // the import specifier as written
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? listFiles(join(dir, e.name))
      : /\.(ts|tsx)$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );
}

/** `src/ui/chords/x.tsx` → `ui/chords`; `src/model/x.ts` → `model`. */
function moduleOf(srcRelative: string): string {
  const [a, b] = srcRelative.split('/');
  return a === 'ui' ? `ui/${b}` : (a ?? '');
}

function importsOf(file: string): Import[] {
  const text = readFileSync(file, 'utf8');
  const from = moduleOf(relative(SRC, file).split('\\').join('/'));
  const specs = [...text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(
    (m) => m[1] ?? '',
  );
  return specs.map((spec) => ({ file: relative(SRC, file), from, spec }));
}

const files = listFiles(SRC);
const imports = files.flatMap(importsOf);

function packageName(spec: string): string {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? '');
}

describe('architecture (docs/ARCHITECTURE.md §3)', () => {
  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(20);
    expect(imports.length).toBeGreaterThan(50);
  });

  it('every source folder has rules (or is `app`)', () => {
    const modules = new Set(files.map((f) => moduleOf(relative(SRC, f).split('\\').join('/'))));
    for (const m of modules)
      expect(m === 'app' || m in RULES, `no import rules for src/${m}`).toBe(true);
  });

  it('modules import only what the table allows, and only through index.ts', () => {
    const problems: string[] = [];
    for (const { file, from, spec } of imports) {
      if (from === 'app') continue;
      const rules = RULES[from];
      if (!rules) continue;

      if (spec.startsWith('.')) {
        // Relative imports must stay inside the module's own folder.
        const target = relative(SRC, resolve(SRC, dirname(file), spec))
          .split('\\')
          .join('/');
        if (moduleOf(target) !== from)
          problems.push(`${file}: relative import leaves the module (${spec})`);
        continue;
      }
      if (spec.startsWith('@/')) {
        const target = spec.slice(2);
        const to = moduleOf(target);
        if (to === from) {
          problems.push(`${file}: import your own module through a relative path, not "${spec}"`);
        } else if (!rules.internal.includes(to)) {
          problems.push(`${file}: ${from} may not import ${to} ("${spec}")`);
        } else if (target !== to && !target.endsWith('.css')) {
          problems.push(`${file}: import ${to} through its index.ts, not "${spec}"`);
        }
        continue;
      }
      const pkg = packageName(spec);
      const owner = EXCLUSIVE[pkg];
      if (owner && owner !== from) problems.push(`${file}: "${pkg}" may only be used in ${owner}`);
      if (!spec.startsWith('node:') && !rules.packages.includes(pkg) && !(pkg === 'vitest')) {
        // Tests next to a module may use vitest; anything else must be on the module's list.
        problems.push(`${file}: ${from} may not use the package "${pkg}"`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('model and theory stay framework-free', () => {
    const bad = imports.filter(
      (i) =>
        ['model', 'theory'].includes(i.from) &&
        /^(react|react-dom|zustand|tone)(\/|$)/.test(i.spec),
    );
    expect(bad).toEqual([]);
  });
});
