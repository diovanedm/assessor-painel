/* Praticar um protocolo (29/12/2026): uma tela por passo, com campo pra escrever e timer.
   A nota do protocolo não muda. O que ele escreve fica no aparelho até tocar em Guardar. */
export const MINUTOS = 10;
export const novo = (agora = Date.now()) => ({ passo: 'pare', inicio: agora, lista: '', tarefa: '', acaba: '', ate: 0, rodadas: 0, travou: 0, ideias: [], parei: '', fim: '' });
export const itensDaLista = txt => [...new Set(String(txt || '').split('\n').map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean))];
export const relogio = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** O registro que vai pra nota: { titulo, texto }. */
export function registro(e) {
  const uma = s => String(s || '').replace(/\s+/g, ' ').trim();
  const fim = { terminei: '✅ Terminei', parei: '⏸️ Parei no meio', descanso: '🪫 Parei pra descansar' }[e.fim] || 'Parei';
  const lista = (nome, itens) => itens.length ? ['', `**${nome}:**`, '', ...itens.map(i => `- ${uma(i)}`)] : [];
  const L = [`- **Escolhi:** ${uma(e.tarefa) || 'não cheguei a escolher'}`];
  if (uma(e.acaba)) L.push(`- **Acaba quando:** ${uma(e.acaba)}`);
  L.push(`- **Como acabou:** ${fim}`, `- **Rodadas de ${MINUTOS} min:** ${e.rodadas}`);
  if (uma(e.parei)) L.push(`- **Parei em / próximo passo:** ${uma(e.parei)}`);
  L.push(...lista('O que estava na cabeça', itensDaLista(e.lista).filter(i => i !== e.tarefa)), ...lista('Ideias que surgiram no meio', e.ideias));
  return { titulo: uma(e.tarefa).slice(0, 70) || 'Perdi o foco', texto: L.join('\n') };
}

const ORDEM = ['pare', 'anote', 'reduza', 'aja'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Monta a tela. `guardar(registro)` devolve uma promessa com true quando gravou. */
export function montar(el, { ler, gravar, apagar, guardar, sair, protocolo }) {
  let e = { ...novo(), ...(ler() || {}) }, vivo = true, som = null, trava = null, tocou = false;
  const anotar = () => gravar(e);
  const botao = (acao, txt, tipo = '') => `<button type="button" class="pr-b ${tipo}" data-pr="${acao}">${txt}</button>`;
  const campo = (nome, rotulo, dica) => `<label class="pr-campo"><span>${rotulo}</span><input data-prc="${nome}" value="${esc(e[nome])}" placeholder="${esc(dica)}" autocomplete="off"></label>`;

  const telas = {
    pare: () => `<h1 tabindex="-1">🛑 Pare</h1>
      <ul class="pr-lista"><li>Solte o teclado e o celular</li><li>Levante e beba água</li><li>Respire fundo 5 vezes</li></ul>
      ${botao('ir:anote', 'Fiz, próximo', 'forte')}`,
    anote: () => `<h1 tabindex="-1">📝 Anote tudo</h1><p>O que está puxando sua atenção? Uma coisa por linha, sem organizar.</p>
      <textarea data-prc="lista" rows="7" aria-label="O que está na cabeça" placeholder="responder o João&#10;corrigir o botão&#10;pagar a conta">${esc(e.lista)}</textarea>
      ${botao('ir:reduza', 'Pronto, próximo', 'forte')}`,
    reduza: () => { const it = itensDaLista(e.lista); return `<h1 tabindex="-1">☝️ Escolha uma</h1><p>A que vence hoje. Se nenhuma vencer, a mais perto de acabar.</p>
      ${it.length ? `<div class="pr-itens" role="group" aria-label="Sua lista">${it.map((x, i) => `<button type="button" data-pr="item:${i}" aria-pressed="${x === e.tarefa}">${esc(x)}</button>`).join('')}</div>` : ''}
      ${campo('tarefa', 'Agora eu só vou…', 'corrigir o botão')}${campo('acaba', 'Acaba quando…', 'eu fizer o commit')}
      <p class="pr-erro" role="alert"></p>${botao('comecar', `Começar ${MINUTOS} minutos`, 'forte')}`; },
    aja: () => `<p class="pr-so">Agora eu só vou</p><h1 tabindex="-1">${esc(e.tarefa)}</h1>${e.acaba ? `<p>Acaba quando ${esc(e.acaba)}</p>` : ''}
      <div class="pr-tempo" role="timer">${relogio(e.ate - Date.now())}</div>
      <div class="pr-ideia"><input data-pr-ideia aria-label="Ideia que surgiu" placeholder="Surgiu outra ideia? Anote e volte" autocomplete="off">${botao('ideia', 'Anotar')}</div>
      <p class="pr-conta" role="status">${conta()}</p>
      ${botao('terminei', '✅ Terminei', 'forte')}${botao('ir:trocar', 'Preciso parar ou trocar', 'leve')}`,
    tocou: () => `<h1 tabindex="-1">⏰ Deu ${MINUTOS} minutos</h1><p>Como foi com <b>${esc(e.tarefa)}</b>?</p>
      ${botao('terminei', '✅ Terminei', 'forte')}${botao('mais', `🔁 Engatei, mais ${MINUTOS} min`)}${botao('travou', '✂️ Não andou')}${botao('ir:trocar', 'Preciso parar', 'leve')}`,
    menor: () => `<h1 tabindex="-1">✂️ Corte pela metade</h1><p>Qual é um pedaço menor de <b>${esc(e.tarefa)}</b>?</p>
      ${campo('menor', 'Agora eu só vou…', 'só abrir o arquivo e achar a linha')}<p class="pr-erro" role="alert"></p>${botao('menor', `Começar ${MINUTOS} minutos`, 'forte')}`,
    descanso: () => `<h1 tabindex="-1">🪫 Pare de insistir</h1><p>Não andou duas vezes. Confira:</p>
      <ul class="pr-lista"><li>Comi?</li><li>Bebi água?</li><li>Dormi bem?</li><li>Estou ansioso com algo?</li><li>Sei exatamente qual é o próximo passo?</li></ul>
      <p>Caminhe 10 minutos e volte para algo <b>fácil</b>.</p>${botao('descansar', 'Vou caminhar', 'forte')}${botao('ir:menor', 'Tentar um pedaço menor', 'leve')}`,
    trocar: () => `<h1 tabindex="-1">⏸️ Antes de sair</h1><p>Escreva onde parou, para voltar sem esforço.</p>
      ${campo('parei', 'Parei em… O próximo passo é…', 'Parei no estilo. Falta testar no Android')}${botao('parei', 'Parar aqui', 'forte')}${e.ate > Date.now() ? botao('ir:aja', 'Voltar para a tarefa', 'leve') : ''}`,
    fim: () => `<h1 tabindex="-1">${e.fim === 'terminei' ? '✅ Você terminou' : '👍 Tudo anotado'}</h1><p><b>${esc(e.tarefa)}</b></p>
      ${e.fim === 'terminei' ? '<p>Descanse 5 minutos antes da próxima.</p>' : ''}
      ${e.ideias.length ? `<p>Ideias que podem esperar:</p><ul class="pr-lista">${e.ideias.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
      ${botao('guardar', 'Guardar na Memória', 'forte')}${botao('zerar', 'Fechar sem guardar', 'leve')}`,
  };
  const conta = () => e.ideias.length ? `${e.ideias.length} ${e.ideias.length === 1 ? 'ideia anotada' : 'ideias anotadas'}` : '';

  function mostrar(foco = true) {
    if (!telas[e.passo]) e.passo = 'pare';
    const n = ORDEM.indexOf(e.passo);
    el.innerHTML = `<div class="pr">${n >= 0 ? `<div class="pr-passos" role="img" aria-label="Passo ${n + 1} de 4">${ORDEM.map((_, i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}
      ${telas[e.passo]()}<nav class="pr-pe">${n > 0 && n < 3 ? `<button type="button" data-pr="ir:${ORDEM[n - 1]}">← Voltar</button>` : ''}${e.passo !== 'pare' && e.passo !== 'fim' ? '<button type="button" data-pr="zerar">Começar de novo</button>' : ''}${protocolo ? `<a href="${esc(protocolo)}">Ver o protocolo</a>` : ''}</nav></div>`;
    if (foco) (el.querySelector('textarea') || el.querySelector('h1'))?.focus({ preventScroll: true });
  }
  const ir = passo => { e.passo = passo; anotar(); mostrar(); scrollTo(0, 0); };
  async function telaLigada(sim) {
    try { if (sim && !trava) { trava = await navigator.wakeLock?.request('screen'); trava?.addEventListener('release', () => { trava = null; }); } else if (!sim) { await trava?.release(); trava = null; } } catch { trava = null; }
  }
  function rodada() {
    try { som ||= new AudioContext(); som.resume(); } catch { som = null; }
    e.ate = Date.now() + MINUTOS * 6e4; e.rodadas++; tocou = false; telaLigada(true); ir('aja');
  }
  function apito() {
    if (som) for (const t of [0, .35, .7]) { const o = som.createOscillator(), g = som.createGain(); o.frequency.value = 740; g.gain.setValueAtTime(.18, som.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, som.currentTime + t + .28); o.connect(g).connect(som.destination); o.start(som.currentTime + t); o.stop(som.currentTime + t + .3); }
    try { navigator.vibrate?.([200, 120, 200]); } catch { }
  }
  function bater() {
    if (!vivo || e.passo !== 'aja') return;
    const falta = e.ate - Date.now(), t = el.querySelector('.pr-tempo');
    if (t && t.textContent !== relogio(falta)) t.textContent = relogio(falta);
    if (falta > 0 || tocou) return;
    tocou = true;
    // Não perde a ideia que ele estava digitando quando o tempo acabou.
    guardarIdeia(); apito(); telaLigada(false); ir('tocou');
  }
  function guardarIdeia() {
    const c = el.querySelector('[data-pr-ideia]'), v = c?.value.trim();
    if (!v) return;
    e.ideias = [...e.ideias, v]; c.value = ''; anotar();
    el.querySelector('.pr-conta').textContent = conta();
  }
  const falta = (nome, msg) => { el.querySelector('.pr-erro').textContent = msg; el.querySelector(`[data-prc="${nome}"]`)?.focus(); };
  const acabar = fim => { guardarIdeia(); e.fim = fim; telaLigada(false); ir('fim'); };

  async function agir(acao, b) {
    const [a, x] = acao.split(':');
    if (a === 'ir') { guardarIdeia(); ir(x); }
    else if (a === 'item') { e.tarefa = itensDaLista(e.lista)[x] || ''; anotar(); mostrar(false); el.querySelector('[data-prc="acaba"]').focus(); }
    else if (a === 'comecar') { if (!e.tarefa.trim()) return falta('tarefa', 'Escolha ou escreva uma coisa só.'); rodada(); }
    else if (a === 'ideia') { guardarIdeia(); el.querySelector('[data-pr-ideia]').focus(); }
    else if (a === 'mais') rodada();
    else if (a === 'travou') { e.travou++; ir(e.travou >= 2 ? 'descanso' : 'menor'); }
    else if (a === 'menor') { if (!e.menor?.trim()) return falta('menor', 'Escreva um pedaço menor.'); e.tarefa = e.menor.trim(); e.menor = ''; e.acaba = ''; rodada(); }
    else if (a === 'terminei' || a === 'parei') acabar(a);
    else if (a === 'descansar') acabar('descanso');
    else if (a === 'zerar') {
      if (!b.dataset.certeza && (e.lista.trim() || e.tarefa.trim())) { b.dataset.certeza = '1'; b.textContent = 'Toque de novo para apagar'; return; }
      const fechar = e.passo === 'fim'; telaLigada(false); e = novo(); apagar(); if (fechar) sair(); else mostrar();
    } else if (a === 'guardar') {
      b.disabled = true; b.textContent = 'Guardando…';
      if (await guardar(registro(e))) { e = novo(); apagar(); if (vivo) sair(); }
      else if (vivo) { b.disabled = false; b.textContent = 'Tentar guardar de novo'; }
    }
  }
  const clique = ev => { const b = ev.target.closest('[data-pr]'); if (b) agir(b.dataset.pr, b); };
  const digita = ev => { const c = ev.target.dataset?.prc; if (c) { e[c] = ev.target.value; anotar(); } };
  const tecla = ev => {
    if (ev.key !== 'Enter' || ev.isComposing || ev.target.tagName !== 'INPUT') return;
    ev.preventDefault();
    if (ev.target.matches('[data-pr-ideia]')) guardarIdeia(); else el.querySelector('.pr-b.forte')?.click();
  };
  const volta = () => { if (document.visibilityState === 'visible') { bater(); if (e.passo === 'aja') telaLigada(true); } };
  el.addEventListener('click', clique); el.addEventListener('input', digita); el.addEventListener('keydown', tecla);
  document.addEventListener('visibilitychange', volta);
  const relogioVivo = setInterval(bater, 250);
  mostrar();
  if (e.passo === 'aja') telaLigada(true);
  return () => {
    guardarIdeia(); vivo = false; clearInterval(relogioVivo); telaLigada(false); som?.close?.();
    el.removeEventListener('click', clique); el.removeEventListener('input', digita); el.removeEventListener('keydown', tecla);
    document.removeEventListener('visibilitychange', volta); el.replaceChildren();
  };
}
