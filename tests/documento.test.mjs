import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../escrita.mjs';
import { normalizar, lerTabela, textoDaTabela, htmlDaLinha } from '../editor.mjs';

const nota = '---\ntipo: area\narea: trabalho\natualizado: 2026-12-01\n---\n\n# Trabalho\n\nintro\nsem parágrafo\n\n## Agora\n* um\n\n* dois\n\n## Metas\n\n| Meta | Atual |\n|:--|---:|\n| a \\| b |  |\n\n## Histórico\n\nfim\n';
const { corpo } = E.corpoDaNota(nota);
const doc = { documento: true };
const n = normalizar(corpo, doc);

test('abrir e não mexer devolve a nota igual; mexer numa seção só muda ela', () => {
  assert.equal(E.mesclarSecoes(corpo, n, n), corpo);
  assert.equal(E.trocarDocumento(nota, { original: corpo, novo: corpo }), nota);
  const novo = E.mesclarSecoes(corpo, n, n.replace('- dois', '- três'));
  const t = E.trocarDocumento(nota, { original: corpo, novo });
  assert.match(t, /intro\nsem parágrafo\n\n## Agora\n\n- um\n- três\n\n## Metas\n\n\| Meta \| Atual \|\n\|:--\|---:\|/);
  assert.match(E.trocarDocumento(nota, { original: corpo, novo: corpo, titulo: 'Apsis' }), /\n# Apsis\n\nintro/);
});

test('mudança em outro lugar se junta; na mesma seção, para', () => {
  const novo = corpo.replace('fim', 'fim dele') + '\n\n## Nova\n\nx';
  const fora = nota.replace('* um', '* um do assessor');
  const t = E.trocarDocumento(fora, { original: corpo, novo });
  assert.match(t, /um do assessor[\s\S]*fim dele\n\n## Nova\n\nx\n$/);
  assert.throws(() => E.trocarDocumento(nota.replace('fim', 'outro fim'), { original: corpo, novo }), e => e.code === 'mudou');
  assert.doesNotMatch(E.trocarDocumento(nota, { original: corpo, novo: corpo.replace(/## Agora[\s\S]*?(?=## Metas)/, '') }), /Agora/);
});

test('registro aberto: salva se é o mesmo, para se mudou ou sumiu', () => {
  const p = '# P\n\n## 2026-12-01 ter · A\n\num\n\n## 2026-12-02 qua\n\ndois\n';
  const k = '2026-12-01 ter · A';
  assert.match(E.trocarRegistroAberto(p, k, 'um', { data: '2026-12-01', titulo: 'B', texto: 'novo' }), /## 2026-12-01 ter · B\n\nnovo\n\n## 2026-12-02/);
  assert.throws(() => E.trocarRegistroAberto(p, k, 'outro', { data: '2026-12-01', titulo: 'A', texto: 'x' }), e => e.code === 'mudou');
  assert.throws(() => E.trocarRegistroAberto(p, 'nada', 'um', {}), e => e.code === 'mudou');
});

test('o dia muda na área e na cópia do diário, sem tocar nas linhas das outras áreas', () => {
  const area = '# R\n\n## 2026-12-17 qui\n\n- um\n- dois\n', diario = '# D\n\n## 2026-12-17 qui\n\n- saúde\n- um\n- inglês\n- dois\n';
  assert.equal(E.trocarDia(area, '2026-12-17', '- um\n- dois', '- um!\n- dois'), '# R\n\n## 2026-12-17 qui\n\n- um!\n- dois\n');
  assert.equal(E.trocarNoDiario(diario, '2026-12-17', '- um\n- dois', '- um!\n- dois'), '# D\n\n## 2026-12-17 qui\n\n- saúde\n- um!\n- dois\n- inglês\n');
  assert.equal(E.trocarNoDiario(diario, '2026-12-17', '- sumiu', '- x'), diario);
  assert.equal(E.trocarDia('# R\n', '2026-12-17', '', '- novo'), '# R\n\n## 2026-12-17 qui\n\n- novo\n');
  assert.equal(E.trocarDia(area, '2026-12-17', '- um\n- dois', ''), '# R\n');
});

test('um aviso só por página na caixa', () => {
  const i = '- 2026-12-17 10:00 — ✍️ Editou no painel: "A" → x.md';
  const c = E.naCaixaUmaVez('# Caixa\n', i, 'A', 'x.md');
  assert.equal(E.naCaixaUmaVez(c, i.replace('10:00', '10:05'), 'A', 'x.md'), c);
  assert.match(E.naCaixaUmaVez(c, i.replace('"A"', '"B"'), 'B', 'x.md'), /"A"[\s\S]*"B"/);
});

test('tabela: barra escapada, célula vazia e alinhamento voltam', () => {
  const t = '| A | B |\n|:--|---:|\n| x \\| y | [[n\\|nome]] |\n|  | 2 |';
  assert.equal(textoDaTabela(lerTabela(t)), t);
  assert.match(htmlDaLinha('abrir 🆔 6b07 e https://x.com/a_b_c).'), /data-md="🆔 6b07"[^>]*>TickTick<\/span> e .*data-md="https:\/\/x\.com\/a_b_c".*\)\.$/);
});

test('no conflito, a versão dele vale só na seção disputada', () => {
  const o = '## A\n\na\n\n## B\n\nb', fora = '## A\n\na de fora\n\n## B\n\nb de fora', dele = '## A\n\na\n\n## B\n\nb dele';
  assert.throws(() => E.juntarMudancas(fora, o, dele), e => e.code === 'mudou');
  assert.equal(E.juntarMudancas(fora, o, dele, true), '## A\n\na de fora\n\n## B\n\nb dele');
});
