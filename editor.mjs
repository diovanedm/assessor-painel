/* ─────────────── Editor de página inteira (17/12/2026) ───────────────
   Escreve em blocos, como no Notion, e guarda em markdown, como as notas do repositório.
   A primeira metade é texto → texto (testada em tests/editor.test.mjs); a segunda mexe na tela.
   O que o editor não conhece (tabela, bloco de código) vira um bloco "raw" e volta igual. */

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LISTA = new Set(['li', 'ol', 'todo']);

/* ─────────────── markdown → blocos ───────────────
   bloco = { t: p|h|h4|li|ol|todo|q|hr|raw, x: texto em markdown, n: recuo, c: marcado, k: número } */
export function blocosDoTexto(md) {
  const L = String(md ?? '').replace(/\r\n?/g, '\n').split('\n'), out = [];
  const recuo = s => Math.floor(s.replace(/\t/g, '  ').length / 2);
  const nivel = s => { const a = out[out.length - 1]; return a && (LISTA.has(a.t) || (a.t === 'p' && a.n)) ? Math.min(recuo(s), (a.n || 0) + 1) : 0; };
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    let m;
    if ((m = /^\s*(`{3,}|~{3,})/.exec(l))) {
      const buf = [l];
      while (++i < L.length) { buf.push(L[i]); if (L[i].trim().startsWith(m[1])) break; }
      out.push({ t: 'raw', x: buf.join('\n') });
      continue;
    }
    if (/^\s*\|/.test(l)) {
      const buf = [l];
      while (i + 1 < L.length && /^\s*\|/.test(L[i + 1])) buf.push(L[++i]);
      out.push({ t: 'raw', x: buf.join('\n') });
      continue;
    }
    if (!l.trim()) continue;
    // Dentro de um registro, "#" e "##" quebrariam a nota: todo título vira "###" (ou "####").
    if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) out.push({ t: m[1].length > 3 ? 'h4' : 'h', x: m[2].trim() });
    else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) out.push({ t: 'hr', x: '' });
    else if ((m = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(l))) out.push({ t: 'todo', x: m[3].trimEnd(), n: nivel(m[1]), c: m[2] !== ' ' });
    else if ((m = /^(\s*)[-*+]\s+(.*)$/.exec(l))) out.push({ t: 'li', x: m[2].trimEnd(), n: nivel(m[1]) });
    else if ((m = /^(\s*)(\d+)[.)]\s+(.*)$/.exec(l))) out.push({ t: 'ol', x: m[3].trimEnd(), n: nivel(m[1]), k: +m[2] });
    else if ((m = /^>\s?(.*)$/.exec(l))) out.push({ t: 'q', x: m[1].trimEnd() });
    else {
      const ind = /^\s*/.exec(l)[0];
      out.push({ t: 'p', x: l.trim(), n: nivel(ind) });
    }
  }
  return out;
}

/* ─────────────── blocos → markdown ─────────────── */
export function textoDosBlocos(blocos) {
  const out = [], conta = [];
  let ant = null, raiz = '';
  for (const b of blocos) {
    const n = b.n || 0, x = String(b.x ?? '');
    const colado = LISTA.has(b.t) || (b.t === 'p' && n > 0);
    if (b.t !== 'hr' && !x.trim()) continue;
    let l;
    if (b.t === 'ol') {
      conta.length = n + 1;
      conta[n] = conta[n] == null ? (b.k || 1) : conta[n] + 1;
    } else if (colado) conta.length = b.t === 'p' ? conta.length : Math.min(conta.length, n);
    else conta.length = 0;
    const pad = '  '.repeat(n);
    if (b.t === 'h') l = `### ${x.trim()}`;
    else if (b.t === 'h4') l = `#### ${x.trim()}`;
    else if (b.t === 'li') l = `${pad}- ${x.trim()}`;
    else if (b.t === 'ol') l = `${pad}${conta[n]}. ${x.trim()}`;
    else if (b.t === 'todo') l = `${pad}- [${b.c ? 'x' : ' '}] ${x.trim()}`;
    else if (b.t === 'q') l = `> ${x.trim()}`;
    else if (b.t === 'hr') l = '---';
    else if (b.t === 'raw') l = x.replace(/^\n+|\s+$/g, '');
    else l = pad + x.trim();
    // Lista com marcador seguida de lista numerada (ou o contrário) são duas listas.
    const familia = b.t === 'ol' ? 'ol' : 'li', outra = colado && !n && raiz && raiz !== familia;
    const junto = ant && ((colado && ant.colado && !outra) || (b.t === 'q' && ant.t === 'q'));
    raiz = colado ? (n ? raiz : familia) : '';
    if (out.length && !junto) out.push('');
    out.push(l);
    ant = { t: b.t, colado };
  }
  return out.join('\n');
}

/* ─────────────── dentro da linha: **negrito**, _itálico_, `código`, links e [[notas]] ─────────────── */
const INLINE = /(`[^`\n]+`)|(\[\[[^\]\n]+\]\]|!?\[[^\]\n]*\]\([^)\s]+\))|\*\*(?=\S)([\s\S]*?\S)\*\*|~~(?=\S)([\s\S]*?\S)~~|\*(?=[^\s*])([^*\n]*[^\s*])\*|(?<![\p{L}\p{N}_])_(?=[^\s_])([^_\n]*[^\s_])_(?![\p{L}\p{N}_])/gu;
export function htmlDaLinha(x) {
  const s = String(x ?? '');
  let out = '', fim = 0;
  for (const m of s.matchAll(INLINE)) {
    out += esc(s.slice(fim, m.index));
    fim = m.index + m[0].length;
    if (m[1]) out += `<code>${esc(m[1].slice(1, -1))}</code>`;
    else if (m[2]) {
      const nota = /^\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]$/.exec(m[2]);
      const nome = nota ? nota[2] || nota[1] : /^!?\[([^\]]*)\]/.exec(m[2])[1] || 'link';
      out += `<span class="ed-ficha" contenteditable="false" data-md="${esc(m[2])}">${nota ? '' : '↗ '}${esc(nome)}</span>`;
    } else if (m[3]) out += `<b>${htmlDaLinha(m[3])}</b>`;
    else if (m[4]) out += `<s>${htmlDaLinha(m[4])}</s>`;
    else if (m[5]) out += `<i data-m="*">${htmlDaLinha(m[5])}</i>`;
    else out += `<i>${htmlDaLinha(m[6])}</i>`;
  }
  return out + esc(s.slice(fim));
}
const marcar = (t, m) => { const p = /^(\s*)([\s\S]*?)(\s*)$/.exec(t); return p[2] ? p[1] + m + p[2] + m + p[3] : t; };
/** O contrário: o conteúdo de um bloco na tela → markdown. Quebras (<br>) viram "\n". */
export function linhaDoNo(no) {
  let out = '';
  for (const c of no.childNodes) {
    if (c.nodeType === 3) { out += c.nodeValue.replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, ''); continue; }
    if (c.nodeType !== 1) continue;
    if (c.dataset?.md) { out += c.dataset.md; continue; }
    const tag = c.tagName;
    if (tag === 'BR') { out += '\n'; continue; }
    const dentro = linhaDoNo(c);
    if (tag === 'CODE') out += dentro.trim() ? `\`${dentro}\`` : dentro;
    else if (tag === 'B' || tag === 'STRONG') out += marcar(dentro, '**');
    else if (tag === 'I' || tag === 'EM') out += marcar(dentro, c.dataset?.m || '_');
    else if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') out += marcar(dentro, '~~');
    else if (tag === 'A' && c.getAttribute('href')) out += `[${dentro}](${c.getAttribute('href')})`;
    else out += dentro;
  }
  return out;
}

/* ─────────────── na tela ─────────────── */
export const TIPOS = [
  ['p', 'Texto', 'Aa', 'texto paragrafo normal'],
  ['h', 'Título', 'T', 'titulo cabecalho'],
  ['h4', 'Subtítulo', 't', 'subtitulo menor'],
  ['li', 'Lista', '•', 'lista topicos marcadores'],
  ['ol', 'Lista numerada', '1.', 'lista numerada numeros passos'],
  ['q', 'Citação', '❝', 'citacao fala destaque'],
  ['hr', 'Linha divisória', '—', 'linha divisoria separador'],
];
const ATALHO = [[/^#{1,3}$/, 'h'], [/^#{4,6}$/, 'h4'], [/^[-*+•]$/, 'li'], [/^\d+[.)]$/, 'ol'], [/^>$/, 'q']];
const semAcento = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const htmlDoBloco = b => {
  const attrs = `data-t="${b.t}"${b.n ? ` data-n="${b.n}" style="--n:${b.n}"` : ''}${b.c ? ' data-c="1"' : ''}${b.k ? ` data-k0="${b.k}"` : ''}`;
  if (b.t === 'hr') return `<div class="bl" ${attrs} contenteditable="false"><hr></div>`;
  if (b.t === 'raw') return `<div class="bl" ${attrs} spellcheck="false">${esc(b.x) || '<br>'}</div>`;
  return `<div class="bl" ${attrs}>${htmlDaLinha(b.x) || '<br>'}</div>`;
};

/** Liga o editor num elemento. `aoMudar` roda a cada alteração dele (nunca ao abrir). */
export function criarEditor(el, { texto = '', dica = '', aoMudar = () => {} } = {}) {
  const doc = el.ownerDocument, win = doc.defaultView;
  el.contentEditable = 'true';
  el.classList.add('ed-corpo');
  el.setAttribute('role', 'textbox');
  el.setAttribute('aria-multiline', 'true');
  el.spellcheck = true;
  let menu = null, sel = 0, opcoes = [];
  const desfazer = [], refazer = [];
  let grupo = 0;

  const blocos = () => [...el.children];
  const sels = () => { const s = win.getSelection(); return s.rangeCount && el.contains(s.anchorNode) ? s : null; };
  const blocoDe = no => { while (no && no.parentNode !== el) no = no.parentNode; return no?.nodeType === 1 ? no : null; };
  const atual = () => { const s = sels(); return s ? blocoDe(s.anchorNode) || (s.anchorNode === el ? el.children[Math.min(s.anchorOffset, el.children.length - 1)] : null) : null; };
  const tipo = b => b?.dataset.t || 'p';
  const nivelDe = b => +b.dataset.n || 0;
  const novo = (t, n = 0) => { const d = doc.createElement('div'); d.className = 'bl'; definir(d, t, n); d.innerHTML = '<br>'; return d; };
  function definir(b, t, n = 0) {
    b.dataset.t = t;
    if (n > 0) { b.dataset.n = n; b.style.setProperty('--n', n); } else { delete b.dataset.n; b.removeAttribute('style'); }
    if (t !== 'todo') delete b.dataset.c;
    if (t !== 'ol') { delete b.dataset.k; delete b.dataset.k0; }
  }
  const vazio = b => !b.textContent.replace(/[\u200b\ufeff]/g, '').trim() && !b.querySelector('[data-md],hr');
  function cursor(b, noFim = false) {
    const r = doc.createRange();
    r.selectNodeContents(b);
    r.collapse(!noFim);
    if (noFim && b.lastChild?.nodeName === 'BR') { r.setStartBefore(b.lastChild); r.collapse(true); }
    const s = win.getSelection();
    s.removeAllRanges(); s.addRange(r);
    b.scrollIntoView?.({ block: 'nearest' });
  }
  /* Texto do bloco antes do cursor (pra saber se ele está no começo e pros atalhos). */
  function antes(b) {
    const s = sels();
    if (!s) return '';
    const r = doc.createRange();
    r.selectNodeContents(b);
    try { r.setEnd(s.anchorNode, s.anchorOffset); } catch { return ''; }
    const f = r.cloneContents();
    return f.textContent + (f.querySelector?.('[data-md]') ? '\u0001' : '');
  }

  /* Depois de qualquer mexida: todo filho é um bloco, números em ordem e o aviso de página vazia. */
  function arrumar() {
    for (const no of [...el.childNodes]) {
      if (no.nodeType === 1 && no.classList.contains('bl')) {
        // O navegador às vezes põe um bloco dentro do outro ao apagar ou colar.
        for (const filho of [...no.querySelectorAll('.bl')]) no.after(filho);
        if (!no.firstChild && tipo(no) !== 'hr') no.innerHTML = '<br>';
        for (const sp of [...no.querySelectorAll('span[style],font')]) if (!sp.dataset.md) sp.replaceWith(...sp.childNodes);
        continue;
      }
      if (no.nodeType === 3 && !no.nodeValue.trim()) { no.remove(); continue; }
      const b = novo('p');
      b.innerHTML = '';
      no.before(b);
      if (no.nodeType === 1 && /^(DIV|P|BR)$/.test(no.tagName)) { b.append(...no.childNodes); no.remove(); if (!b.firstChild) b.innerHTML = '<br>'; }
      else b.append(no);
    }
    if (!el.children.length) el.append(novo('p'));
    const conta = [];
    for (const b of blocos()) {
      const t = tipo(b), n = nivelDe(b);
      if (t === 'ol') { conta.length = n + 1; conta[n] = conta[n] == null ? (+b.dataset.k0 || 1) : conta[n] + 1; b.dataset.k = conta[n]; }
      else if (LISTA.has(t)) conta.length = Math.min(conta.length, n);
      else if (!(t === 'p' && n)) conta.length = 0;
    }
    const so = el.children.length === 1 && tipo(el.firstChild) === 'p' && vazio(el.firstChild);
    el.classList.toggle('vazio', so);
    if (so) el.dataset.dica = dica;
  }

  /* ── desfazer ── */
  const foto = () => {
    const b = atual(), i = b ? blocos().indexOf(b) : -1;
    return { html: el.innerHTML, i, pos: b ? antes(b).length : 0 };
  };
  function guardarFoto(forcar) {
    const agora = Date.now(), f = foto();
    if (desfazer.length && desfazer[desfazer.length - 1].html === f.html) return;
    if (forcar || agora - grupo > 700) desfazer.push(f);
    grupo = agora;
    if (desfazer.length > 120) desfazer.shift();
    refazer.length = 0;
  }
  function voltar(de, para) {
    const agora = foto();
    let f = de.pop();
    while (f && f.html === agora.html) f = de.pop();
    if (!f) return;
    para.push(agora);
    el.innerHTML = f.html;
    arrumar();
    const b = blocos()[f.i];
    if (b) porCursor(b, f.pos);
    grupo = 0;
    fecharMenu(); aoMudar();
  }
  function porCursor(b, pos) {
    const w = doc.createTreeWalker(b, 4);
    let no, resta = pos;
    while ((no = w.nextNode())) {
      if (no.parentElement.closest('[data-md]')) { resta -= no.length; continue; }
      if (resta <= no.length) { const r = doc.createRange(); r.setStart(no, Math.max(0, resta)); r.collapse(true); const s = win.getSelection(); s.removeAllRanges(); s.addRange(r); return; }
      resta -= no.length;
    }
    cursor(b, true);
  }
  const mudou = () => { arrumar(); aoMudar(); };

  /* ── ações ── */
  function trocarTipo(t) {
    const s = sels();
    if (!s) return el.focus();
    guardarFoto(true);
    const r = s.getRangeAt(0), lista = blocos();
    const a = lista.indexOf(blocoDe(r.startContainer) || atual()), z = lista.indexOf(blocoDe(r.endContainer) || atual());
    const alvo = lista.slice(Math.max(0, a), Math.max(a, z) + 1);
    if (t === 'hr') {
      const b = alvo[alvo.length - 1], d = doc.createElement('div'), p = novo('p');
      d.innerHTML = htmlDoBloco({ t: 'hr' });
      if (vazio(b)) b.replaceWith(d.firstChild, p); else b.after(d.firstChild, p);
      cursor(p);
      return mudou();
    }
    const igual = alvo.every(b => tipo(b) === t);
    for (const b of alvo) if (!['hr', 'raw'].includes(tipo(b))) definir(b, igual ? 'p' : t, LISTA.has(t) && !igual ? nivelDe(b) : 0);
    mudou();
  }
  function recuar(quanto) {
    const s = sels();
    if (!s) return false;
    const r = s.getRangeAt(0), lista = blocos();
    const a = lista.indexOf(blocoDe(r.startContainer)), z = lista.indexOf(blocoDe(r.endContainer));
    const alvo = lista.slice(a, z + 1).filter(b => LISTA.has(tipo(b)));
    if (!alvo.length) return false;
    guardarFoto(true);
    for (const b of alvo) {
      const ant = b.previousElementSibling;
      const teto = ant && LISTA.has(tipo(ant)) ? nivelDe(ant) + 1 : 0;
      definir(b, tipo(b), Math.max(0, Math.min(nivelDe(b) + quanto, teto, 5)));
    }
    mudou();
    return true;
  }
  function enfatizar(cmd) { el.focus(); guardarFoto(true); doc.execCommand(cmd); mudou(); }
  function apagarSelecao() { const s = sels(); if (s && !s.isCollapsed) { s.deleteFromDocument(); arrumar(); } }

  function quebrar() {
    guardarFoto(true);
    apagarSelecao();
    const s = sels(), b = atual();
    if (!b) return;
    const t = tipo(b), n = nivelDe(b);
    if (t === 'raw') {
      // Enter dentro de tabela ou código é linha nova; numa linha vazia no fim, sai do bloco.
      if (/\n$/.test(antes(b)) && !b.textContent.slice(antes(b).length).trim()) {
        b.textContent = b.textContent.replace(/\n+$/, '');
        const p = novo('p'); b.after(p); cursor(p); return mudou();
      }
      const r = s.getRangeAt(0), no = doc.createTextNode(b.textContent.length === antes(b).length && !/\n$/.test(b.textContent) ? '\n\n' : '\n');
      r.insertNode(no); r.setStart(no, 1); r.collapse(true); s.removeAllRanges(); s.addRange(r);
      return mudou();
    }
    if (t === 'hr') { const p = novo('p'); b.after(p); cursor(p); return mudou(); }
    if (vazio(b) && t !== 'p') { definir(b, n ? t : 'p', Math.max(0, n - 1)); cursor(b); return mudou(); }
    const r = doc.createRange();
    r.selectNodeContents(b);
    r.setStart(s.anchorNode, s.anchorOffset);
    const resto = r.extractContents();
    const d = novo(['h', 'h4'].includes(t) ? 'p' : t, n);
    d.innerHTML = '';
    d.append(resto);
    for (const x of [...d.querySelectorAll('b,i,s,code,strong,em')]) if (!x.textContent) x.remove();
    if (vazio(d)) d.innerHTML = '<br>';
    if (vazio(b)) b.innerHTML = '<br>';
    b.after(d);
    cursor(d);
    mudou();
  }
  function apagarNoComeco(ev) {
    const s = sels(), b = atual();
    if (!s?.isCollapsed || !b || antes(b)) return;
    const t = tipo(b), ant = b.previousElementSibling;
    if (t !== 'p' && t !== 'raw') {
      ev.preventDefault(); guardarFoto(true);
      definir(b, LISTA.has(t) && nivelDe(b) ? t : 'p', Math.max(0, nivelDe(b) - 1));
      return mudou();
    }
    if (!ant) { if (t === 'raw' && vazio(b)) { ev.preventDefault(); definir(b, 'p'); mudou(); } return; }
    ev.preventDefault(); guardarFoto(true);
    if (tipo(ant) === 'hr') { ant.remove(); return mudou(); }
    if (vazio(b)) { b.remove(); cursor(ant, true); return mudou(); }
    if (vazio(ant)) { ant.remove(); cursor(b); return mudou(); }
    if (tipo(ant) === 'raw' || t === 'raw') return cursor(ant, true);
    const marca = doc.createTextNode('\u200b');
    if (ant.lastChild?.nodeName === 'BR') ant.lastChild.remove();
    ant.append(marca, ...b.childNodes);
    b.remove();
    const r = doc.createRange(); r.setStart(marca, 1); r.collapse(true); s.removeAllRanges(); s.addRange(r);
    mudou();
  }
  function atalhoDeBloco() {
    const b = atual(), s = sels();
    if (!b || !s?.isCollapsed) return false;
    const a = antes(b);
    if (tipo(b) === 'p' && /^-{3}$/.test(b.textContent.trim())) { b.innerHTML = '<br>'; cursor(b); trocarTipo('hr'); return true; }
    const m = /^(\S+)[ \u00a0]$/.exec(a);
    // Numa lista, digitar "- " de novo não repete o marcador; "1. " troca pra numerada.
    const alvo = m && ATALHO.find(([re, t]) => re.test(m[1]) && (tipo(b) === 'p' || (LISTA.has(tipo(b)) && ['li', 'ol'].includes(t))));
    if (!alvo) return false;
    guardarFoto(true);
    const r = doc.createRange();
    r.selectNodeContents(b); r.setEnd(s.anchorNode, s.anchorOffset); r.deleteContents();
    if (vazio(b)) b.innerHTML = '<br>';
    definir(b, alvo[1], LISTA.has(alvo[1]) ? nivelDe(b) : 0);
    if (alvo[1] === 'ol') b.dataset.k0 = parseInt(m[1], 10);
    cursor(b);
    return true;
  }

  /* ── menu "/" ── */
  function fecharMenu() { menu?.remove(); menu = null; }
  function desenharMenu() {
    menu.innerHTML = opcoes.map(([t, nome, ic], i) => `<button type="button" role="option" data-t="${t}" aria-selected="${i === sel}"><span aria-hidden="true">${ic}</span>${nome}</button>`).join('');
    menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  function verMenu() {
    const b = atual(), m = b && ['p', 'li', 'ol', 'q'].includes(tipo(b)) && /^\/([\p{L}\d ]{0,18})$/u.exec(antes(b));
    if (!m) return fecharMenu();
    const q = semAcento(m[1].trim());
    opcoes = TIPOS.filter(([, nome, , busca]) => !q || semAcento(nome).includes(q) || busca.includes(q));
    if (!opcoes.length) return fecharMenu();
    if (!menu) {
      menu = doc.createElement('div');
      menu.className = 'ed-menu'; menu.setAttribute('role', 'listbox'); menu.setAttribute('aria-label', 'Tipo de bloco');
      menu.addEventListener('pointerdown', ev => { ev.preventDefault(); const o = ev.target.closest('[data-t]'); if (o) escolher(o.dataset.t); });
      el.parentElement.append(menu);
    }
    sel = Math.min(sel, opcoes.length - 1);
    desenharMenu();
    const c = el.parentElement.getBoundingClientRect(), r = b.getBoundingClientRect();
    menu.style.left = `${Math.max(0, r.left - c.left)}px`;
    const abaixo = win.innerHeight - r.bottom > menu.offsetHeight + 70 || r.top < menu.offsetHeight + 70;
    menu.style.top = abaixo ? `${r.bottom - c.top + 6}px` : `${r.top - c.top - menu.offsetHeight - 6}px`;
  }
  function escolher(t) {
    const b = atual();
    fecharMenu(); sel = 0;
    if (!b) return;
    const s = sels(), r = doc.createRange();
    guardarFoto(true);
    r.selectNodeContents(b); r.setEnd(s.anchorNode, s.anchorOffset); r.deleteContents();
    if (vazio(b)) b.innerHTML = '<br>';
    cursor(b);
    if (tipo(b) === t) return mudou();
    trocarTipo(t);
  }

  /* ── eventos ── */
  el.addEventListener('beforeinput', ev => {
    const k = ev.inputType;
    if (k === 'insertParagraph' || k === 'insertLineBreak') { if (ev.cancelable) { ev.preventDefault(); if (menu) escolher(opcoes[sel][0]); else quebrar(); } return; }
    if (k === 'historyUndo') { ev.preventDefault(); return voltar(desfazer, refazer); }
    if (k === 'historyRedo') { ev.preventDefault(); return voltar(refazer, desfazer); }
    if (k === 'insertFromDrop') { ev.preventDefault(); return; }
    if (k === 'deleteContentBackward') { apagarNoComeco(ev); if (ev.defaultPrevented) return; }
    const s = sels();
    guardarFoto(Boolean(s && !s.isCollapsed) || / /.test(ev.data || ''));
  });
  el.addEventListener('input', ev => {
    if (!ev.isComposing || /[ \u00a0]$/.test(ev.data || '')) atalhoDeBloco();
    mudou();
    verMenu();
  });
  el.addEventListener('keydown', ev => {
    if (ev.isComposing) return;
    if (menu) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + opcoes.length) % opcoes.length; return desenharMenu(); }
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); return fecharMenu(); }
      if (ev.key === 'Tab') { ev.preventDefault(); return escolher(opcoes[sel][0]); }
    }
    const cmd = ev.metaKey || ev.ctrlKey;
    if (cmd && !ev.altKey && ev.key.toLowerCase() === 'z') { ev.preventDefault(); return ev.shiftKey ? voltar(refazer, desfazer) : voltar(desfazer, refazer); }
    if (cmd && ev.key.toLowerCase() === 'y') { ev.preventDefault(); return voltar(refazer, desfazer); }
    if (ev.key === 'Tab' && recuar(ev.shiftKey ? -1 : 1)) ev.preventDefault();
  });
  el.addEventListener('blur', () => setTimeout(fecharMenu, 150));
  el.addEventListener('click', ev => {
    // A caixinha de um item de marcar (só existe em texto que já tinha) fica na margem do bloco.
    const b = ev.target.closest?.('.bl[data-t="todo"]');
    if (b && ev.clientX < b.getBoundingClientRect().left + 26 + nivelDe(b) * 24) { guardarFoto(true); if (b.dataset.c) delete b.dataset.c; else b.dataset.c = '1'; return mudou(); }
    if (ev.target === el) { const u = el.lastElementChild; if (u && ev.clientY > u.getBoundingClientRect().bottom) irProFim(); }
  });
  el.addEventListener('paste', ev => {
    const txt = ev.clipboardData?.getData('text/plain');
    ev.preventDefault();
    if (!txt) return;
    guardarFoto(true);
    apagarSelecao();
    let b = atual();
    if (!b) { irProFim(); b = atual(); }
    if (!b) return;
    const bs = tipo(b) === 'raw' ? [] : blocosDoTexto(txt);
    if (tipo(b) === 'raw' || (bs.length === 1 && bs[0].t === 'p')) {
      const s = sels(), r = s.getRangeAt(0), no = doc.createTextNode(tipo(b) === 'raw' ? txt.replace(/\r\n?/g, '\n') : bs[0].x);
      if (b.lastChild?.nodeName === 'BR' && vazio(b)) { b.innerHTML = ''; b.append(no); } else r.insertNode(no);
      r.setStart(no, no.length); r.collapse(true); s.removeAllRanges(); s.addRange(r);
      return mudou();
    }
    if (!bs.length) return;
    const resto = doc.createRange(), s = sels();
    resto.selectNodeContents(b); resto.setStart(s.anchorNode, s.anchorOffset);
    const cauda = resto.extractContents();
    const t = doc.createElement('div');
    t.innerHTML = bs.map(htmlDoBloco).join('');
    const novos = [...t.children];
    b.after(...novos);
    if (cauda.textContent.trim()) { const f = novo(tipo(b), nivelDe(b)); f.innerHTML = ''; f.append(cauda); novos[novos.length - 1].after(f); }
    if (vazio(b)) b.remove();
    arrumar();
    cursor(novos[novos.length - 1], true);
    aoMudar();
  });

  function irProFim() {
    el.focus({ preventScroll: true });
    let u = el.lastElementChild;
    if (!u || ['hr', 'raw'].includes(tipo(u))) { u = novo('p'); el.append(u); arrumar(); }
    cursor(u, true);
  }
  function ler() {
    const bs = [];
    for (const b of blocos()) {
      const t = tipo(b);
      if (t === 'raw') { bs.push({ t, x: b.innerText ? b.innerText.replace(/\u00a0/g, ' ') : b.textContent }); continue; }
      // Uma quebra que o navegador pôs dentro do bloco vira outro bloco do mesmo tipo.
      linhaDoNo(b).split('\n').forEach(x => bs.push({ t, x, n: nivelDe(b), c: Boolean(b.dataset.c), k: +b.dataset.k0 || 0 }));
    }
    return textoDosBlocos(bs);
  }
  function escrever(md) {
    el.innerHTML = blocosDoTexto(md).map(htmlDoBloco).join('');
    desfazer.length = refazer.length = 0; grupo = 0;
    arrumar();
  }
  escrever(texto);
  return { el, ler, escrever, focar: irProFim, trocarTipo, enfatizar, recuar, desfazer: () => voltar(desfazer, refazer), refazer: () => voltar(refazer, desfazer),
    definirDica(t) { dica = t; arrumar(); }, tipoAtual: () => (atual() ? tipo(atual()) : null) };
}
