import test from 'node:test';
import assert from 'node:assert/strict';
import { atalhosFixos } from '../memoria.mjs';

test('só nota com atalho no frontmatter, e fora do arquivo, vira botão', () => {
  const f = (path, meta) => ({ path, area: 'carreira', meta });
  const A = atalhosFixos({ a: f('a.md', { atalho: ' 🛑 Abrir ' }), b: f('b.md', {}), c: f('c.md', { atalho: 'X', arquivado: '2026-11-22' }) });
  assert.deepEqual(A, [{ path: 'a.md', area: 'carreira', sens: false, nome: '🛑 Abrir' }]);
});
