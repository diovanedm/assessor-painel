import test from 'node:test';
import assert from 'node:assert/strict';
import { destinoDaEscrita, linkDaEscrita, comRascunho, nomeDoRascunho } from '../paginas.mjs';
import { destinoDaArea, linkDoRegistro } from '../areas.mjs';
import { itensDaPagina, novoCaso, noDia } from '../escrita.mjs';

const areas = ['trabalho', 'emocional'];

test('cada página de escrever tem um endereço que volta no mesmo lugar', () => {
  for (const d of [
    { modo: 'nova', area: 'trabalho', destino: 'dia' }, { modo: 'nova', area: 'trabalho', destino: 'dia', data: '2026-12-12' },
    { modo: 'nova', area: 'trabalho', destino: 'p:areas/trabalho/daily.md' }, { modo: 'nova', area: 'trabalho', destino: 't:ideias' },
    { modo: 'editar', area: 'trabalho', path: 'areas/trabalho/daily.md', chave: '2026-12-12 sáb · Prós/contras §2 100%' },
    { modo: 'agora', area: 'emocional', path: 'areas/emocional/emocional.md' }, { modo: 'caso', area: 'trabalho' }, { modo: 'caso', area: '' },
    { modo: 'caso-agora', path: 'casos/tv-samsung.md' }, { modo: 'caso-acontecimento', path: 'casos/tv-samsung.md' },
  ]) {
    const v = destinoDaEscrita(linkDaEscrita(d), areas);
    for (const k in d) assert.equal(v[k], d[k], `${k} em ${linkDaEscrita(d)}`);
  }
  assert.equal(destinoDaEscrita('#area/trabalho', areas), null);
  assert.equal(destinoDaEscrita('#escrever/trabalho/pasta/..%2Fx', areas).destino, 'dia');
  assert.equal(destinoDaEscrita('#escrever/caso-agora/eu/perfil', areas).modo, 'nova');
});

test('um registro abre como página própria dentro da pasta', () => {
  const chave = '2026-12-12 sáb · Prós/contras';
  const d = destinoDaArea(linkDoRegistro('areas/trabalho/daily.md', chave), areas);
  assert.deepEqual([d.vista, d.path, d.chave], ['nota', 'areas/trabalho/daily.md', chave]);
});

test('rascunho: um por endereço, o mais novo em cima, e o vazio some', () => {
  let r = comRascunho({}, '#a', { texto: 'oi', em: '1' });
  r = comRascunho(r, '#b', { titulo: 'B', em: '2' });
  assert.deepEqual(Object.keys(r), ['#b', '#a']);
  assert.deepEqual(Object.keys(comRascunho(r, '#b', { titulo: ' ' })), ['#a']);
  assert.equal(nomeDoRascunho({ texto: '### Minha **ideia**\nresto' }), 'Minha ideia');
});

test('registro do dia: sem título, uma coisa por linha; com título, o texto entra embaixo dele', () => {
  assert.deepEqual(itensDaPagina({ texto: 'Academia\n\nCorrida', prefixo: '✅' }), ['- ✅ Academia', '- ✅ Corrida']);
  assert.deepEqual(itensDaPagina({ titulo: 'Reunião', texto: 'Falamos da versão.\n\n### Combinados\n\n- entregar\n  - testar\n\n---' }),
    ['- **Reunião**', '  - Falamos da versão.', '  - **Combinados**', '  - entregar', '    - testar']);
  const t = noDia('# R\n', '2026-12-17', itensDaPagina({ titulo: 'Só o título' }));
  assert.match(t, /## 2026-12-17 qui\n\n- \*\*Só o título\*\*\n$/);
});

test('caso novo guarda a página inteira: 1º parágrafo no Agora, o resto embaixo', () => {
  const t = novoCaso({ titulo: 'Geladeira', area: 'trabalho', resumo: '', agora: 'Abri o chamado.\n\n### Detalhes\n\n- marca', hoje: '2026-12-17' });
  assert.match(t, /\*\*Agora \(17\/12\):\*\* Abri o chamado\.\n\n### Detalhes\n\n- marca\n\n## Contatos/);
  assert.match(novoCaso({ titulo: 'G', agora: '- item', hoje: '2026-12-17' }), /## Onde está\n\n- item\n\n## Contatos/);
});
