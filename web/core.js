'use strict';
/* ===== Utilidades ===== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const brl = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'});
const money = n => brl.format(n || 0);
const cents = n => Math.round((Number(n) || 0) * 100) / 100;
const sum = (arr, f) => cents(arr.reduce((t, x) => t + f(x), 0));
function parseMoney(s) {
  s = String(s ?? '').replace(/[R$\s]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? cents(n) : NaN;
}
const moneyInput = n => n ? cents(n).toFixed(2).replace('.', ',') : '';

const DOW = ['dom','seg','ter','qua','qui','sex','sáb'];
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const monthOf = s => s.slice(0, 7);
const addMonths = (m, n) => { const [y, mm] = m.split('-').map(Number); const d = new Date(y, mm - 1 + n, 1, 12); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const daysIn = m => { const [y, mm] = m.split('-').map(Number); return new Date(y, mm, 0).getDate(); };
const fmtDM = s => `${s.slice(8)}/${s.slice(5, 7)}`;
const fmtDow = s => `${DOW[toDate(s).getDay()]}, ${fmtDM(s)}`;
const fmtLong = s => { const d = toDate(s); return `${['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'][d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const monthName = m => `${MESES[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const monthShort = m => `${MESES[Number(m.slice(5)) - 1].slice(0, 3)}/${m.slice(2, 4)}`;
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(toDate(s)) === s;
const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const mins = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const hhmm = m => { m = ((m % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

/* ===== Turnos ===== */
const TURNOS = {
  M:  {nome:'Manhã', cod:'M',  desloc:0,   dur:360},
  T:  {nome:'Tarde', cod:'T',  desloc:360, dur:360},
  SD: {nome:'Diurno 12h', cod:'SD', desloc:0, dur:720},
  SN: {nome:'Noturno 12h', cod:'SN', desloc:720, dur:720},
  P24:{nome:'24 horas', cod:'24h', desloc:0, dur:1440},
  OU: {nome:'Outro horário', cod:'', desloc:60, dur:240}
};
function turnoHoras(turno, v) {
  const base = mins(v?.inicio || '07:00'), t = TURNOS[turno];
  return {ini: hhmm(base + t.desloc), fim: hhmm(base + t.desloc + t.dur)};
}
function duracao(p) { let d = mins(p.fim) - mins(p.ini); if (d <= 0) d += 1440; return d / 60; }
const codOf = p => TURNOS[p.turno].cod || `${+duracao(p).toFixed(1)}h`;
const startOf = p => toDate(p.data).setHours(0, mins(p.ini), 0, 0);
const endOf = p => startOf(p) + duracao(p) * 36e5;
const isNight = p => p.turno === 'SN' || mins(p.ini) >= 17 * 60 || mins(p.ini) < 4 * 60;
const fmtH = h => `${(+h.toFixed(1)).toLocaleString('pt-BR')}h`;

/* ===== Estado ===== */
const emptyState = () => ({vinculos: [], pessoas: [], plantoes: [], acertos: [], recebidos: {}, bloqueios: [], lembretes: {on: false, regras: []}});
let S = emptyState();

/* Valida tudo que vem do armazenamento ou de um backup. */
function normalize(raw) {
  const str = (x, n = 120) => typeof x === 'string' ? x.slice(0, n) : '';
  const id = x => typeof x === 'string' && /^[a-z0-9_-]{1,40}$/i.test(x) ? x : '';
  const num = x => Number.isFinite(+x) ? cents(x) : 0;
  const arr = x => Array.isArray(x) ? x.filter(i => i && typeof i === 'object') : [];
  /* aceita o formato antigo (um plantão) e o novo (vários) */
  const lista = (x, antigo) => [...new Set([...(Array.isArray(x) ? x : []), antigo].map(id).filter(Boolean))];
  const pags = x => arr(x).filter(p => isDate(p.data)).map(p => ({data: p.data, valor: num(p.valor), ...(p.comp ? {comp: true} : {})}));
  const out = emptyState();
  out.vinculos = arr(raw.vinculos).filter(v => id(v.id)).map(v => ({
    id: v.id, nome: str(v.nome) || 'Sem nome', sigla: str(v.sigla, 8), cor: Math.min(7, Math.max(0, v.cor | 0)),
    tipo: str(v.tipo, 30), forma: v.forma === 'mensal' ? 'mensal' : 'plantao', salario: num(v.salario),
    valores: Object.fromEntries(Object.keys(TURNOS).map(k => [k, num(v.valores?.[k])])),
    diaPg: Math.min(31, Math.max(1, (v.diaPg | 0) || 5)), defasagem: Math.min(3, Math.max(0, v.defasagem | 0)),
    inicio: isTime(v.inicio) ? v.inicio : '07:00', desde: /^\d{4}-\d{2}$/.test(v.desde) ? v.desde : monthOf(today())
  }));
  out.pessoas = arr(raw.pessoas).filter(p => id(p.id)).map(p => ({id: p.id, nome: str(p.nome) || 'Sem nome', tel: str(p.tel, 30)}));
  out.plantoes = arr(raw.plantoes).filter(p => id(p.id) && isDate(p.data)).map(p => ({
    id: p.id, v: id(p.v), data: p.data, turno: TURNOS[p.turno] ? p.turno : 'OU',
    ini: isTime(p.ini) ? p.ini : '07:00', fim: isTime(p.fim) ? p.fim : '19:00',
    valor: num(p.valor), extra: !!p.extra, obs: str(p.obs, 300), origem: id(p.origem)
  }));
  out.acertos = arr(raw.acertos).filter(a => id(a.id) && (a.tipo === 'repasse' || a.tipo === 'troca')).map(a => {
    const base = {id: a.id, tipo: a.tipo, pessoa: id(a.pessoa), pags: pags(a.pags), venc: isDate(a.venc) ? a.venc : '', obs: str(a.obs, 300), criado: isDate(a.criado) ? a.criado : today()};
    return a.tipo === 'repasse'
      ? {...base, dir: a.dir === 'peguei' ? 'peguei' : 'passei', plantao: id(a.plantao), valor: num(a.valor), pagador: a.pagador === 'direto' ? 'direto' : 'entre'}
      : {...base, meus: lista(a.meus, a.meu), facos: lista(a.facos, a.faco), dif: num(a.dif), baixa: !!a.baixa};
  });
  out.bloqueios = arr(raw.bloqueios).filter(b => id(b.id) && isDate(b.ini) && isDate(b.fim) && b.fim >= b.ini)
    .map(b => ({id: b.id, ini: b.ini, fim: b.fim, titulo: str(b.titulo, 60) || 'Bloqueado'}));
  const L = raw.lembretes && typeof raw.lembretes === 'object' ? raw.lembretes : {};
  out.lembretes = {on: !!L.on, regras: arr(L.regras).filter(r => id(r.id)).slice(0, 12).map(r => ({
    id: r.id, tipo: r.tipo === 'vespera' ? 'vespera' : 'antes', min: Math.min(20160, Math.max(1, (r.min | 0) || 60)),
    hora: isTime(r.hora) ? r.hora : '20:00', v: id(r.v), titulo: str(r.titulo, 80), msg: str(r.msg, 200)}))};
  for (const [k, r] of Object.entries(raw.recebidos || {}))
    if (/^[a-z0-9_-]{1,40}\|\d{4}-\d{2}$/i.test(k) && r && isDate(r.data)) out.recebidos[k] = {data: r.data, valor: num(r.valor)};
  return out;
}

/* ===== Consultas ===== */
const vinc = id => S.vinculos.find(v => v.id === id);
const AVULSO = {id:'avulso', nome:'Avulso', sigla:'Avulso', cor:7, forma:'plantao', valores:{}, inicio:'07:00', diaPg:0, defasagem:0};
const vOf = p => vinc(p.v) || AVULSO;
const sigla = v => v.sigla || v.nome.slice(0, 6);
const plantao = id => S.plantoes.find(p => p.id === id);
const pessoa = id => S.pessoas.find(p => p.id === id) || {id:'', nome:'Colega', tel:''};
const byTime = (a, b) => startOf(a) - startOf(b);

let IX = {};
function reindex() {
  IX = {};
  const at = id => IX[id] || (IX[id] = {});
  for (const a of S.acertos) {
    if (a.tipo === 'repasse') { if (a.plantao) at(a.plantao)[a.dir === 'passei' ? 'ced' : 'ass'] = a; }
    else { a.meus.forEach(i => at(i).ced = a); a.facos.forEach(i => at(i).ass = a); }
  }
}
/* Passado adiante: não conta nas horas. */
const cedido = p => !!IX[p.id]?.ced;
/* Dinheiro entre colegas gerado por um repasse ou troca. */
function divida(a) {
  let total = 0, lado = '';
  if (a.tipo === 'repasse' && a.pagador === 'entre') { total = a.valor; lado = a.dir === 'peguei' ? 'receber' : 'pagar'; }
  if (a.tipo === 'troca' && a.dif) { total = Math.abs(a.dif); lado = a.dif > 0 ? 'receber' : 'pagar'; }
  const pago = sum(a.pags, p => p.valor);
  return {total, lado, pago, aberto: Math.max(0, cents(total - pago))};
}
function plantaoDevido(a) {
  if (a.tipo !== 'troca' || a.baixa) return '';
  if (a.meus.length && !a.facos.length) return 'devo';
  if (a.facos.length && !a.meus.length) return 'medeve';
  return '';
}
const aberto = a => divida(a).aberto > 0 || !!plantaoDevido(a);
const idsDoAcerto = a => a.tipo === 'repasse' ? [a.plantao] : [...a.meus, ...a.facos];
const plantaoDoAcerto = a => idsDoAcerto(a).map(plantao).find(Boolean);
const horasDe = ids => ids.reduce((t, i) => t + (plantao(i) ? duracao(plantao(i)) : 0), 0);
const faixa = p => { const f = iso(new Date(endOf(p))); return f === p.data ? `${p.ini} às ${p.fim}` : `${p.ini} às ${p.fim} de ${fmtDow(f)}`; };

/* Choque de horário: dois plantões seus não podem se sobrepor (um que termina quando o outro começa é permitido).
   Plantões passados ou trocados não contam. `ignorar` = ids a desconsiderar; `extras` = candidatos ainda não salvos. */
function choque(c, ignorar, extras = []) {
  const s = startOf(c), e = endOf(c);
  return [...S.plantoes.filter(p => !(ignorar && ignorar.has(p.id)) && !cedido(p)), ...extras].find(p => startOf(p) < e && endOf(p) > s) || null;
}
const msgChoque = (d, q) => `${fmtDM(d)} choca com ${codOf(q)} ${sigla(vOf(q))} de ${fmtDM(q.data)} (${faixa(q)}). Dois plantões não podem se sobrepor.`;
/* Dias bloqueados (evento, viagem, folga combinada): não aceitam plantão novo. */
const bloqueioDia = d => S.bloqueios.find(b => b.ini <= d && d <= b.fim) || null;
function bloqueio(c) {   /* um plantão noturno também ocupa o dia seguinte */
  for (const d of [c.data, iso(new Date(endOf(c) - 1))]) { const b = bloqueioDia(d); if (b) return b; }
  return null;
}
const periodoBloqueio = b => b.ini === b.fim ? fmtDM(b.ini) : `${fmtDM(b.ini)} a ${fmtDM(b.fim)}`;
const msgBloqueio = (d, b) => `${fmtDM(d)} está bloqueado: ${b.titulo} (${periodoBloqueio(b)}). Remova o bloqueio para lançar plantão neste dia.`;
const dataAcerto = a => plantaoDoAcerto(a)?.data || a.criado;
const doLocal = (p, v) => v.id === 'avulso' ? !vinc(p.v) : p.v === v.id;
/* Total combinado (pago ou não) em uma lista de repasses e trocas. */
function totais(list) {
  const lado = l => sum(list.filter(a => divida(a).lado === l), a => divida(a).total);
  return {receber: lado('receber'), pagar: lado('pagar')};
}
function resumo(v, mes) {
  const trab = S.plantoes.filter(p => doLocal(p, v) && monthOf(p.data) === mes && !cedido(p));
  const acertos = S.acertos.filter(a => { const p = plantaoDoAcerto(a); return p && doLocal(p, v) && monthOf(p.data) === mes; });
  return {qtd: trab.length, horas: trab.reduce((t, p) => t + duracao(p), 0), ...totais(acertos)};
}
function saldos() {
  const map = new Map();
  for (const a of [...S.acertos].sort((x, y) => dataAcerto(x).localeCompare(dataAcerto(y)))) {
    if (!aberto(a)) continue;
    if (!map.has(a.pessoa)) map.set(a.pessoa, {p: pessoa(a.pessoa), receber: [], pagar: [], devo: [], medeve: []});
    const g = map.get(a.pessoa), d = divida(a), pd = plantaoDevido(a);
    if (d.aberto > 0) g[d.lado].push(a);
    if (pd) g[pd].push(a);
  }
  return [...map.values()].map(g => ({...g, aReceber: sum(g.receber, a => divida(a).aberto), aPagar: sum(g.pagar, a => divida(a).aberto)}))
    .sort((a, b) => (b.aReceber - b.aPagar) - (a.aReceber - a.aPagar));
}
/* Sobreposições e jornadas acima de 24h nos próximos 60 dias. */
function alertas() {
  const from = today(), to = addDays(from, 60);
  const list = S.plantoes.filter(p => !cedido(p) && p.data >= addDays(from, -2) && p.data <= to).sort(byTime);
  const out = []; let bloco = null, ant = null;
  const flush = () => { if (bloco && bloco.fim - bloco.ini > 24 * 36e5 && bloco.ultimo >= from) out.push({tipo:'warn', data: bloco.data, texto:`${fmtH((bloco.fim - bloco.ini) / 36e5)} seguidas a partir de ${fmtDow(bloco.data)}`}); };
  for (const p of list) {
    const s = startOf(p), e = endOf(p);
    if (ant && s < endOf(ant) && p.data >= from) out.push({tipo:'bad', data: p.data, texto:`Choque de horário em ${fmtDow(p.data)}: ${codOf(ant)} ${sigla(vOf(ant))} e ${codOf(p)} ${sigla(vOf(p))}`});
    if (bloco && s <= bloco.fim) { bloco.fim = Math.max(bloco.fim, e); bloco.ultimo = p.data; }
    else { flush(); bloco = {ini: s, fim: e, data: p.data, ultimo: p.data}; }
    if (!ant || e > endOf(ant)) ant = p;
  }
  flush();
  for (const p of list) if (p.data >= from) { const b = bloqueio(p); if (b) out.push({tipo:'warn', data: p.data, texto:`Plantão em dia bloqueado (${b.titulo}) em ${fmtDow(p.data)}`}); }
  return out.sort((a, b) => a.data.localeCompare(b.data));
}

/* ===== Lembretes (notificações do app) ===== */
const LEMBRETE_PADRAO = {antes: {titulo: 'Plantão em {quando}', msg: '{turno} em {local}, das {hora} às {fim}.'}, vespera: {titulo: 'Plantão amanhã', msg: '{turno} em {local}: {faixa}.'}};
function textoQuando(min) {
  if (min >= 1440 && min % 1440 === 0) { const d = min / 1440; return d === 1 ? '1 dia' : `${d} dias`; }
  if (min >= 60) { const h = Math.floor(min / 60), m = min % 60; return m ? `${h}h${pad(m)}` : (h === 1 ? '1 hora' : `${h} horas`); }
  return min === 1 ? '1 minuto' : `${min} minutos`;
}
const quandoRegra = r => r.tipo === 'vespera' ? `na véspera, às ${r.hora}` : `${textoQuando(r.min)} antes`;
function preencher(tpl, p, r) {
  const v = vOf(p), mapa = {turno: TURNOS[p.turno].nome, cod: codOf(p), local: v.nome, sigla: sigla(v), hora: p.ini, fim: p.fim, data: fmtDow(p.data), faixa: faixa(p), dur: fmtH(duracao(p)), quando: r.tipo === 'vespera' ? 'amanhã' : textoQuando(r.min)};
  return tpl.replace(/\{(\w+)\}/g, (m, k) => k in mapa ? mapa[k] : m);
}
/* Próximos avisos (até 45 dias) já com o texto pronto; o app Android agenda e dispara. */
function gerarAlarmes() {
  const L = S.lembretes;
  if (!L.on || !L.regras.length) return [];
  const now = Date.now(), lim = now + 45 * 864e5, out = [], vistos = new Set();
  for (const p of S.plantoes.filter(x => !cedido(x)).sort(byTime)) {
    const ini = startOf(p);
    if (ini > lim || endOf(p) < now) continue;
    for (const r of L.regras) {
      if (r.v && r.v !== p.v) continue;
      let t;
      if (r.tipo === 'vespera') { const d = toDate(addDays(p.data, -1)); d.setHours(+r.hora.slice(0, 2), +r.hora.slice(3), 0, 0); t = d.getTime(); }
      else t = ini - r.min * 6e4;
      if (t <= now || t > lim) continue;
      const base = LEMBRETE_PADRAO[r.tipo];
      const titulo = preencher(r.titulo || base.titulo, p, r), texto = preencher(r.msg || base.msg, p, r), k = `${t}|${titulo}|${texto}`;
      if (vistos.has(k)) continue;
      vistos.add(k); out.push({t, titulo, texto});
    }
  }
  return out.sort((a, b) => a.t - b.t).slice(0, 80);
}

/* ===== Dados para os widgets do app Android ===== */
const COR_HEX = ['#0b7a78','#3d58c4','#a35f00','#bd3562','#7547bd','#2c7a30','#0a6fa8','#5a6870'];
const corHex = v => COR_HEX[v.cor] || COR_HEX[7];
function widgetSnapshot() {
  const now = Date.now(), m0 = monthOf(today());
  const meus = S.plantoes.filter(p => !cedido(p)).sort(byTime);
  const proximos = meus.filter(p => endOf(p) > now - 36e5).slice(0, 40).map(p => ({
    ini: startOf(p), fim: endOf(p), turno: TURNOS[p.turno].nome, cod: codOf(p), local: vOf(p).nome, sigla: sigla(vOf(p)),
    cor: corHex(vOf(p)), noite: isNight(p), faixa: faixa(p), curta: `${p.ini} às ${p.fim}${iso(new Date(endOf(p))) === p.data ? '' : ' (+1)'}`
  }));
  const meses = {};
  for (let i = -1; i <= 6; i++) {
    const m = addMonths(m0, i), dias = {};
    meus.filter(p => monthOf(p.data) === m).forEach(p => (dias[+p.data.slice(8)] || (dias[+p.data.slice(8)] = [])).push([codOf(p), corHex(vOf(p)), +duracao(p).toFixed(1)]));
    meses[m] = dias;
  }
  const bloqueados = {};
  for (let i = -1; i <= 6; i++) { const m = addMonths(m0, i); bloqueados[m] = Array.from({length: daysIn(m)}, (_, k) => k + 1).filter(d => bloqueioDia(`${m}-${pad(d)}`)); }
  const locais = [...S.vinculos, ...(S.plantoes.some(p => !vinc(p.v)) ? [AVULSO] : [])];
  return {v: 2, vazio: !S.vinculos.length && !S.plantoes.length, proximos, meses, bloqueados, alarmes: gerarAlarmes(), vinculos: locais.map(v => ({sigla: sigla(v), cor: corHex(v)}))};
}
let ultimoWidget = '';
function syncWidgets() {
  if (!window.AndroidBridge?.widgetData || Store.mode === 'loading') return;
  try {
    const j = JSON.stringify(widgetSnapshot());
    if (j !== ultimoWidget) { ultimoWidget = j; AndroidBridge.widgetData(j); }
  } catch (e) { /* os widgets só ficam desatualizados */ }
}
