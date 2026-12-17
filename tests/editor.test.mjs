import test from 'node:test';
import assert from 'node:assert/strict';
import { blocosDoTexto, textoDosBlocos, htmlDaLinha } from '../editor.mjs';
import { paragrafos } from '../escrita.mjs';

const volta = t => textoDosBlocos(blocosDoTexto(t));

test('texto com títulos, listas, citação, tabela e código volta igual', () => {
  const t = [
    'Um parágrafo com **negrito**, _itálico_ e [[caso-x|o caso]].', '', '### Título', '', '- um', '  - dentro', '- dois', '', '1. primeiro', '2. segundo', '',
    '> citação', '> segue', '', '---', '', '| Data | O quê |', '|---|---|', '| 2026-12-01 | a \\| b |', '', '```js', 'const a = 1;', '', '- não é lista', '```', '', '- [ ] aberta', '- [x] feita',
  ].join('\n');
  assert.equal(volta(t), t);
  assert.equal(volta(volta(t)), t);
  assert.equal(paragrafos(volta(t)), t, 'a gravação não mexe no que o editor entrega');
});

test('título dentro do registro nunca vira seção da nota (## quebraria a pasta)', () => {
  assert.equal(volta('# Grande\n## Médio\n#### Pequeno'), '### Grande\n\n### Médio\n\n#### Pequeno');
});

test('cada linha de prosa é um parágrafo, e linhas vazias não se acumulam', () => {
  assert.equal(volta('um\ndois\n\n\n\ntrês\n'), 'um\n\ndois\n\ntrês');
  assert.equal(volta(''), '');
});

test('a lista numerada segue a contagem, recomeça depois de um parágrafo e respeita o recuo', () => {
  assert.equal(volta('3. a\n4. b\n\ntexto\n\n1. c'), '3. a\n4. b\n\ntexto\n\n1. c');
  assert.equal(volta('1. a\n   - x\n2. b'), '1. a\n  - x\n2. b');
  assert.equal(textoDosBlocos([{ t: 'ol', x: 'a' }, { t: 'ol', x: 'b' }]), '1. a\n2. b');
});

test('na linha, o HTML é escapado e as notas citadas viram fichas com o markdown original', () => {
  assert.equal(htmlDaLinha('<img src=x> **a _b_**'), '&lt;img src=x&gt; <b>a <i>b</i></b>');
  assert.match(htmlDaLinha('veja [[tv|a TV]] e [site](https://x.com)'), /data-md="\[\[tv\|a TV\]\]">a TV<.*data-md="\[site\]\(https:\/\/x\.com\)">↗ site</);
  assert.equal(htmlDaLinha('2 * 3 * 4 e nome_de_arquivo_x'), '2 * 3 * 4 e nome_de_arquivo_x');
});
