/* ─────────────── Páginas e escrita em tela inteira (17/12/2026) ───────────────
   O endereço de cada página de escrever, e os rascunhos. Nada aqui mexe na tela. */

const dec = s => { try { return decodeURIComponent(s || ''); } catch { return ''; } };
const enc = encodeURIComponent;

/** `#escrever/…` → o que escrever, ou null.
    { modo: nova|caso, area, destino, data }. Editar não tem endereço: é a própria página.
    destino (só em "nova") = 'dia' · 'p:<caminho da pasta>' · 't:<tópico>'. */
export function destinoDaEscrita(hash, areas) {
  const [prefixo, a, sub, ...resto] = String(hash || '').replace(/^#/, '').split('/');
  if (prefixo !== 'escrever') return null;
  const base = { modo: 'nova', area: '', destino: 'dia', data: '' };
  if (a === 'caso') return { ...base, modo: 'caso', area: areas.includes(sub) ? sub : '' };
  if (!areas.includes(a)) return base;
  const b = { ...base, area: a };
  const nome = dec(resto[0]);
  const pasta = nome && !/[/\\]|^\.+$/.test(nome) ? `areas/${a}/${nome}.md` : '';
  if (sub === 'dia') return { ...b, data: /^\d{4}-\d{2}-\d{2}$/.test(resto[0] || '') ? resto[0] : '' };
  if (sub === 'pasta' && pasta) return { ...b, destino: 'p:' + pasta };
  if (sub === 'topico' && /^[a-z]+$/.test(resto[0] || '')) return { ...b, destino: 't:' + resto[0] };
  return b;
}

const nomeDaNota = path => path.split('/').pop().replace(/\.md$/, '');
export function linkDaEscrita({ modo = 'nova', area = '', destino = 'dia', data = '' }) {
  if (modo === 'caso') return `#escrever/caso${area ? '/' + area : ''}`;
  if (!area) return '#escrever';
  if (destino.startsWith('p:')) return `#escrever/${area}/pasta/${enc(nomeDaNota(destino))}`;
  if (destino.startsWith('t:')) return `#escrever/${area}/topico/${destino.slice(2)}`;
  return `#escrever/${area}${data ? '/dia/' + data : ''}`;
}

/* ─────────────── rascunhos ───────────────
   Um por endereço de escrever. Ficam só neste aparelho até ele tocar em Criar página. */
const CAMPOS = ['titulo', 'texto', 'resumo', 'agora', 'novaPasta'];
export const rascunhoVazio = r => !r || !CAMPOS.some(c => String(r[c] || '').trim());
export function comRascunho(todos, hash, r, max = 30) {
  const out = { ...todos };
  delete out[hash];
  if (rascunhoVazio(r)) return out;
  const fica = Object.entries(out).sort((a, b) => String(b[1].em).localeCompare(String(a[1].em))).slice(0, max - 1);
  return Object.fromEntries([[hash, r], ...fica]);
}
export const nomeDoRascunho = r => (String(r.titulo || '').trim() || String(r.texto || r.agora || r.resumo || r.novaPasta || '').trim().split('\n')[0].replace(/^(#+|[-*+>]|\d+\.)\s+/, '').replace(/\*\*/g, '') || 'Sem título').slice(0, 60);
