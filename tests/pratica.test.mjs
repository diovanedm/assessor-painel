import test from 'node:test';
import assert from 'node:assert/strict';
import { itensDaLista, novo, registro, relogio } from '../pratica.mjs';

test('a lista vira itens, sem marcador, vazio nem repetido', () => {
  assert.deepEqual(itensDaLista('- um\n\n2) dois\num \n 3 pães'), ['um', 'dois', '3 pães']);
});
test('relógio', () => { assert.equal(relogio(6e5), '10:00'); assert.equal(relogio(4200), '0:05'); assert.equal(relogio(-1), '0:00'); });
test('o registro leva a escolha, o fim e o que ficou pra depois', () => {
  const r = registro({ ...novo(), lista: 'botão\nconta', tarefa: 'botão', acaba: 'commit', rodadas: 2, ideias: ['ligar'], fim: 'terminei' });
  assert.equal(r.titulo, 'botão');
  assert.match(r.texto, /Acaba quando:\*\* commit\n- \*\*Como acabou:\*\* ✅ Terminei\n- \*\*Rodadas de 10 min:\*\* 2/);
  assert.match(r.texto, /cabeça:\*\*\n\n- conta\n\n\*\*Ideias que surgiram no meio:\*\*\n\n- ligar$/);
});
