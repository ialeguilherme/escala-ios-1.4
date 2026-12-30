/* ===== Ícones ===== */
const PATHS = {
  home:'<path d="M3.5 11 12 4l8.5 7"/><path d="M6 10v10h12V10"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  swap:'<path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/>',
  wallet:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/>',
  case:'<rect x="3" y="7.5" width="18" height="12.5" rx="3"/><path d="M9 7.5V5.8C9 4.8 9.8 4 10.8 4h2.4c1 0 1.800.8 1.8 1.8v1.7M3 13h18"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  down:'<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>',
  trash:'<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  left:'<path d="m15 5-7 7 7 7"/>', right:'<path d="m9 5 7 7-7 7"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.700 1.7M18.7 5.3 17 7M7 17l-1.700 1.7"/>',
  moon:'<path d="M20 14.5A8.500 8.5 0 0 1 9.5 4a8.500 8.5 0 1 0 10.5 10.5Z"/>',
  alert:'<path d="M12 4 2.800 20h18.4L12 4Z"/><path d="M12 10v4.500M12 17.3v.1"/>',
  out:'<path d="M7 17 17 7M9 7h8v8"/>', in:'<path d="M17 7 7 17M15 17H7V9"/>',
  lock:'<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  bell:'<path d="M6 17h12l-1.5-2V10.5a4.5 4.5 0 0 0-9 0V15L6 17Z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  repeat:'<path d="M17 3.500 20.5 7 17 10.5"/><path d="M3.5 12v-1a4 4 0 0 1 4-4h13M7 20.5 3.500 17 7 13.5"/><path d="M20.5 12v1a4 4 0 0 1-4 4h-13"/>'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;

/* ===== Navegação ===== */
const ROUTES = [['inicio','Início','home'], ['agenda','Agenda','cal'], ['repasses','Repasses','swap'], ['receber','Receber','wallet'], ['vinculos','Vínculos','case']];
const UI = {mes: monthOf(today()), dia: today(), filtro:'', aba:'abertos'};
const route = () => ROUTES.some(r => r[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'inicio';

function paintNav() {
  const r = route(), n = Store.mode === 'loading' ? 0 : saldos().length;
  const html = ROUTES.map(([id, nome, ic]) => `<a href="#${id}" ${id === r ? 'aria-current="page"' : ''}>${icon(ic)}<span>${nome}</span>${id === 'receber' && n ? `<span class="count" title="${n} colega(s) com acerto em aberto">${n}</span>` : ''}</a>`).join('');
  $('#sidenav').innerHTML = html; $('#tabbar').innerHTML = html;
  $('.fab').innerHTML = icon('plus');
  $$('[data-act="backup"].fixo').forEach(b => b.innerHTML = icon('down') + 'Backup');
}
/* Faixa de avisos. O botão de desfazer/refazer fica na tela só por 4 segundos. */
let desfazerArmado = null, timerDesfazer = 0;
function paintBanner() {
  const b = [];
  if (Store.problem) b.push(`<div class="banner" role="alert">${esc(Store.problem)}</div>`);
  if (Store.slow) b.push(`<div class="banner" role="alert">Ainda não consegui confirmar seus dados com sua conta. O que aparece pode estar desatualizado.</div>`);
  if (UI.desfazer) b.push(`<div class="banner" role="status"><span>${esc(UI.desfazer.texto)}</span>${btn('desfazer-exclusao', UI.desfazer.btn || 'Desfazer', 'btn-primary btn-sm')}</div>`);
  $('#banner').innerHTML = b.join('');
  const d = UI.desfazer;
  if (d && d !== desfazerArmado) {
    desfazerArmado = d; clearTimeout(timerDesfazer);
    timerDesfazer = setTimeout(() => { if (UI.desfazer === d) { UI.desfazer = null; paintBanner(); } }, 4000);
  }
}
function render() {
  reindex(); paintNav(); paintStatus();
  paintBanner();
  $('#view').innerHTML = Store.mode === 'loading'
    ? '<div class="skeleton"></div><div class="skeleton"></div><p class="muted">Carregando seus plantões…</p>'
    : VIEWS[route()]();
  syncWidgets();
}

const emptyBox = (titulo, texto, acao = '') => `<div class="empty"><b>${titulo}</b><span>${texto}</span>${acao}</div>`;
const btn = (act, label, cls = '', attrs = '') => `<button type="button" class="btn ${cls}" data-act="${act}" ${attrs}>${label}</button>`;
const initials = n => n.replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();

function chip(p) {
  const v = vOf(p), c = cedido(p), ass = IX[p.id]?.ass;
  return `<span class="chip v${v.cor} ${c ? 'ced' : ''}" title="${esc(`${TURNOS[p.turno].nome} ${v.nome}${c ? ' (passado)' : ''}`)}">${ass ? '↙ ' : ''}${esc(codOf(p))}<span class="where"> ${esc(sigla(v))}</span></span>`;
}
/* "Pelo dia dom, 06/12 · SD HM + ..." ou "a combinar" quando o outro lado ainda não tem data. */
const diaDaTroca = (ids, prefixo) => {
  const l = ids.filter(plantao);
  if (!l.length) return `${esc(prefixo)} a combinar`;
  return l.length === 1 ? `${esc(prefixo)} ${esc(shiftText(l[0]))}` : `${esc(prefixo)}:<br>${l.map(i => esc(shiftText(i))).join('<br>')}`;
};
/* Linha de um plantão com ações */
function shiftItem(p, withDate) {
  const v = vOf(p), r = IX[p.id] || {}, notes = [];
  if (r.ass) notes.push(`<span class="status good">${r.ass.tipo === 'troca' ? 'Troca: fazendo por' : 'Peguei de'} ${esc(pessoa(r.ass.pessoa).nome)}${divida(r.ass).total ? ' · ' + money(divida(r.ass).total) : ''}</span>`);
  if (r.ced) notes.push(`<span class="status warn">${r.ced.tipo === 'troca' ? 'Troca: quem faz é' : 'Passei para'} ${esc(pessoa(r.ced.pessoa).nome)}${divida(r.ced).total ? ' · ' + money(divida(r.ced).total) : ''}</span>`);
  /* troca: mostra o dia do plantão que foi dado em troca */
  if (r.ass?.tipo === 'troca') notes.push(`<span class="status good">${diaDaTroca(r.ass.meus, 'Pelo dia')}</span>`);
  if (r.ced?.tipo === 'troca') notes.push(`<span class="status warn">${diaDaTroca(r.ced.facos, 'Em troca, você faz')}</span>`);
  return `<div class="item">
    <div class="code v${v.cor} ${cedido(p) ? 'ced' : ''}">${esc(codOf(p))}</div>
    <div class="grow">
      <b>${esc(v.nome)}</b>
      <div class="small muted">${withDate ? esc(fmtDow(p.data)) + ' · ' : ''}${faixa(p)} (${fmtH(duracao(p))})</div>
      ${p.obs ? `<div class="small">${esc(p.obs)}</div>` : ''}
      ${notes.length ? `<div class="row">${notes.join('')}</div>` : ''}
      <div class="row">
        ${!r.ced ? btn('passar', 'Repassar', 'btn-sm', `data-id="${p.id}"`) + btn('trocar', 'Trocar', 'btn-sm', `data-id="${p.id}"`) : ''}
        ${(r.ced || r.ass) ? btn('desfazer-acerto', (r.ced || r.ass).tipo === 'troca' ? 'Desfazer troca' : 'Desfazer repasse', 'btn-sm', `data-id="${(r.ced || r.ass).id}"`) : ''}
        ${btn('editar-plantao', 'Editar', 'btn-sm btn-ghost', `data-id="${p.id}"`)}
        ${btn('excluir-plantao', 'Excluir', 'btn-sm btn-ghost btn-danger', `data-id="${p.id}"`)}
      </div>
    </div>
  </div>`;
}

/* ===== Início ===== */
function viewInicio() {
  const t = today(), now = Date.now(), mes = monthOf(t);
  if (!S.vinculos.length && !S.plantoes.length) return `<div class="head"><h1>Vamos montar sua escala</h1></div><div class="panel">${emptyBox('Comece pelo primeiro vínculo', 'Cadastre onde você trabalha. Depois é só marcar sua escala no calendário.', btn('novo-vinculo', 'Cadastrar vínculo', 'btn-primary') + btn('importar', 'Já tenho um backup'))}</div>`;
  const meus = S.plantoes.filter(p => !cedido(p)).sort(byTime);
  const next = meus.find(p => endOf(p) > now);
  let hero;
  if (next) {
    const s = startOf(next), v = vOf(next), d = diffDays(t, next.data);
    const horas = Math.round((s - now) / 36e5);
    const quando = s <= now ? 'Você está de plantão agora' : horas < 1 ? 'Seu plantão começa em menos de 1 hora' : horas < 24 ? `Próximo plantão em ${horas}h` : d === 1 ? 'Próximo plantão é amanhã' : `Próximo plantão em ${d} dias`;
    hero = `<section class="sky ${isNight(next) ? 'sky-night' : 'sky-day'}">
      <div class="sky-top"><div class="stack"><span class="when">${quando}</span><h2>${esc(TURNOS[next.turno].nome)}</h2><span>${esc(fmtLong(next.data))} · ${faixa(next)}</span></div>${icon(isNight(next) ? 'moon' : 'sun')}</div>
      <div class="row"><span class="tag"><span class="dot v${v.cor}" style="background:var(--c)"></span>${esc(v.nome)}</span>${IX[next.id]?.ass ? `<span class="tag">Pelo colega ${esc(pessoa(IX[next.id].ass.pessoa).nome)}${IX[next.id].ass.tipo === 'troca' && IX[next.id].ass.meus.some(plantao) ? ' · troca do dia ' + esc(IX[next.id].ass.meus.map(plantao).filter(Boolean).map(q => fmtDM(q.data)).join(', ')) : ''}</span>` : ''}</div>
    </section>`;
  } else hero = `<section class="sky sky-free"><span class="when">Agenda livre</span><h2>Nenhum plantão pela frente</h2><div class="row">${btn('novo-plantao', 'Lançar plantão', 'btn-primary')}${btn('escala', 'Gerar escala')}</div></section>`;

  const week = Array.from({length: 7}, (_, i) => addDays(t, i)).map(day => {
    const l = S.plantoes.filter(p => p.data === day).sort(byTime);
    return `<button type="button" class="${day === t ? 'today' : ''}" data-act="ver-dia" data-dia="${day}" aria-label="${esc(fmtLong(day))}, ${l.length} plantão(ões)"><small>${DOW[toDate(day).getDay()]}</small><b>${toDate(day).getDate()}</b>${l.map(chip).join('') || '<span class="small muted">–</span>'}</button>`;
  }).join('');

  const doMes = S.plantoes.filter(p => monthOf(p.data) === mes && !cedido(p));
  const doMesRep = totais(S.acertos.filter(a => monthOf(dataAcerto(a)) === mes));
  const saldoMes = cents(doMesRep.receber - doMesRep.pagar);
  const folgas = daysIn(mes) - new Set(doMes.map(p => p.data)).size;
  const sal = saldos();
  const alerts = alertas().slice(0, 4);
  const pend = sal.slice(0, 4).map(g => {
    const parts = [];
    if (g.aReceber) parts.push(`<span class="good">te deve ${money(g.aReceber)}</span>`);
    if (g.aPagar) parts.push(`<span class="bad">você deve ${money(g.aPagar)}</span>`);
    if (g.medeve.length) parts.push(`te deve ${g.medeve.length} plantão(ões)`);
    if (g.devo.length) parts.push(`você deve ${g.devo.length} plantão(ões)`);
    return `<div class="item"><div class="avatar">${esc(initials(g.p.nome))}</div><div class="grow"><b>${esc(g.p.nome)}</b><div class="small">${parts.join(' · ')}</div></div></div>`;
  }).join('');

  return `<div class="head"><div><h1>${new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite'}</h1><p>Hoje é ${esc(fmtLong(t))}</p></div></div>
  <div class="cols">
    <div class="stack">
      ${hero}
      <section class="section"><h2>Próximos 7 dias</h2><div class="week">${week}</div></section>
      ${alerts.length ? `<section class="section"><h2>Atenção na escala</h2>${alerts.map(a => `<div class="alert ${a.tipo}">${icon('alert')}<span>${esc(a.texto)}</span></div>`).join('')}</section>` : ''}
    </div>
    <div class="stack">
      <section class="stack"><h2 style="text-transform:capitalize">${esc(monthName(mes))}</h2>
        <div class="stats">
          <div><b>${doMes.length}</b><span>plantões seus</span></div>
          <div><b>${fmtH(doMes.reduce((x, p) => x + duracao(p), 0))}</b><span>de trabalho</span></div>
          <div><b class="${saldoMes < 0 ? 'bad' : ''}">${money(saldoMes)}</b><span>saldo de repasses do mês</span></div>
          <div><b>${folgas}</b><span>dias sem iniciar plantão</span></div>
        </div>
      </section>
      <section class="panel"><div class="row between"><h2>Acertos em aberto</h2><a class="btn btn-sm btn-ghost" href="#receber">Ver tudo</a></div>
        <div class="list">${pend || emptyBox('Tudo acertado', 'Ninguém deve nada a ninguém.')}</div></section>
    </div>
  </div>`;
}

/* ===== Agenda ===== */
function viewAgenda() {
  const m = UI.mes, t = today(), first = m + '-01', start = addDays(first, -toDate(first).getDay());
  const total = Math.ceil((toDate(first).getDay() + daysIn(m)) / 7) * 7;
  if (UI.filtro && UI.filtro !== 'avulso' && !vinc(UI.filtro)) UI.filtro = '';
  const show = p => !UI.filtro || (UI.filtro === 'avulso' ? !vinc(p.v) : p.v === UI.filtro);
  const byDay = {};
  S.plantoes.filter(show).sort(byTime).forEach(p => (byDay[p.data] || (byDay[p.data] = [])).push(p));
  const cells = Array.from({length: total}, (_, i) => addDays(start, i)).map(d => {
    const l = byDay[d] || [], bq = bloqueioDia(d);
    return `<button type="button" class="${monthOf(d) !== m ? 'out' : ''} ${d === t ? 'today' : ''} ${d === UI.dia ? 'sel' : ''} ${bq ? 'blk' : ''}" data-act="dia" data-dia="${d}" aria-pressed="${d === UI.dia}" aria-label="${esc(fmtLong(d))}${bq ? ', bloqueado: ' + esc(bq.titulo) : ''}${l.length ? ': ' + esc(l.map(p => `${TURNOS[p.turno].nome} ${vOf(p).nome}${cedido(p) ? ' passado' : ''}`).join(', ')) : ''}"><span class="num">${toDate(d).getDate()}</span>${bq ? `<span class="chip bloq" title="${esc(bq.titulo)}">🔒<span class="where"> ${esc(bq.titulo)}</span></span>` : ''}${l.slice(0, 3).map(chip).join('')}${l.length > 3 ? `<span class="small muted">+${l.length - 3}</span>` : ''}</button>`;
  }).join('');
  const hasAvulso = S.plantoes.some(p => !vinc(p.v));
  const filtros = [`<button type="button" class="pill-btn" data-act="filtro" data-id="" aria-pressed="${!UI.filtro}">Todos</button>`,
    ...[...S.vinculos, ...(hasAvulso ? [AVULSO] : [])].map(v => `<button type="button" class="pill-btn" data-act="filtro" data-id="${v.id}" aria-pressed="${UI.filtro === v.id}"><span class="dot v${v.cor}"></span>${esc(sigla(v))}</button>`)].join('');
  const dia = (byDay[UI.dia] || []), bqDia = bloqueioDia(UI.dia);
  const bloqueiosFuturos = S.bloqueios.filter(b => b.fim >= t).sort((a, b) => a.ini.localeCompare(b.ini));
  const porLocal = [...S.vinculos, AVULSO].filter(v => !UI.filtro || v.id === UI.filtro).map(v => ({v, ...resumo(v, m)})).filter(x => x.qtd || x.receber || x.pagar);
  const noMes = S.plantoes.filter(p => monthOf(p.data) === m && show(p)).length;
  return `<div class="head"><div><h1>Agenda</h1><p>Toque em um dia para ver, repassar ou trocar.</p></div>
      <div class="row">${btn('escala', icon('cal') + 'Gerar escala', 'btn-primary')}${btn('copiar-escala', 'Copiar escala')}</div></div>
    <div class="filters" role="group" aria-label="Filtrar por vínculo">${filtros}</div>
    <div class="cols">
      <div>
        <div class="cal-bar"><button type="button" class="icon-btn" data-act="mes" data-n="-1" aria-label="Mês anterior">${icon('left')}</button><h2>${esc(monthName(m))}</h2>${btn('hoje', 'Hoje', 'btn-sm')}<button type="button" class="icon-btn" data-act="mes" data-n="1" aria-label="Próximo mês">${icon('right')}</button></div>
        <div class="cal">${DOW.map(d => `<div class="dow">${d}</div>`).join('')}${cells}</div>
        <p class="small muted" style="margin-top:8px">Tracejado: plantão que você passou. Seta ↙: plantão que você faz por um colega. Faixas cinza com 🔒: dia bloqueado.</p>
        ${noMes ? `<div class="row" style="margin-top:12px">${btn('apagar-mes', icon('trash') + `Apagar plantões de ${MESES[Number(m.slice(5)) - 1]} (${noMes})`, 'btn-danger btn-block')}</div>` : ''}
      </div>
      <div class="stack">
        <section class="panel" id="painel-dia"><div class="row between"><h2>${esc(fmtDow(UI.dia))}</h2><div class="row" style="margin:0">${btn('novo-bloqueio', icon('lock') + 'Bloquear', 'btn-sm', `data-dia="${UI.dia}"`)}${btn('novo-plantao', icon('plus') + 'Plantão', 'btn-sm btn-primary', `data-dia="${UI.dia}"`)}</div></div>
          ${bqDia ? `<div class="alert">${icon('lock')}<div class="grow"><b>Dia bloqueado: ${esc(bqDia.titulo)}</b><div class="small muted">${esc(periodoBloqueio(bqDia))}</div><div class="row">${btn('editar-bloqueio', 'Editar', 'btn-sm', `data-id="${bqDia.id}"`)}${btn('excluir-bloqueio', 'Remover bloqueio', 'btn-sm btn-ghost btn-danger', `data-id="${bqDia.id}"`)}</div></div></div>` : ''}
          <div class="list">${dia.map(p => shiftItem(p)).join('') || emptyBox('Dia livre', UI.filtro ? 'Nenhum plantão deste vínculo.' : 'Nenhum plantão neste dia.')}</div></section>
        <section class="panel"><div class="row between"><h2>Dias bloqueados</h2>${btn('novo-bloqueio', icon('lock') + 'Bloquear', 'btn-sm', `data-dia="${UI.dia}"`)}</div>
          <div class="list">${bloqueiosFuturos.map(b => `<div class="item"><div class="avatar">${icon('lock')}</div><div class="grow"><b>${esc(b.titulo)}</b><div class="small muted">${esc(periodoBloqueio(b))}${b.ini.slice(0, 4) !== t.slice(0, 4) ? ' de ' + b.ini.slice(0, 4) : ''}</div></div>${btn('dia', 'Ver', 'btn-sm btn-ghost', `data-dia="${b.ini < t ? t : b.ini}"`)}${btn('editar-bloqueio', 'Editar', 'btn-sm btn-ghost', `data-id="${b.id}"`)}</div>`).join('') || emptyBox('Nenhum dia bloqueado', 'Reserve dias para evento, viagem ou folga combinada. O app não deixa lançar plantão neles.')}</div></section>
        <section class="panel"><div class="row between"><h2>Resumo do mês</h2></div>
          <div class="list">${porLocal.map(x => `<div class="item"><span class="dot v${x.v.cor}" style="margin-top:6px"></span><div class="grow"><b>${esc(x.v.nome)}</b><div class="small muted">${x.qtd} plantão(ões) · ${fmtH(x.horas)}</div></div><div class="val small">${x.receber ? `<div class="good">+ ${money(x.receber)}</div>` : ''}${x.pagar ? `<div class="bad">− ${money(x.pagar)}</div>` : ''}</div></div>`).join('') || emptyBox('Sem plantões', 'Lance plantões ou marque sua escala para este mês.')}</div></section>
      </div>
    </div>`;
}

/* ===== Repasses e trocas ===== */
const listaTexto = ids => ids.map(shiftText).join(' + ');
const textoAcerto = a => listaTexto(idsDoAcerto(a));
const nPlantoes = n => n > 1 ? `${n} plantões` : `${n} plantão`;
function shiftText(id) { const p = plantao(id); return p ? `${fmtDow(p.data)} · ${codOf(p)} ${sigla(vOf(p))}` : ''; }
function acertoItem(a) {
  const d = divida(a), pd = plantaoDevido(a), nome = pessoa(a.pessoa).nome;
  let titulo, linhas = [], status = [], ic;
  if (a.tipo === 'repasse') {
    ic = a.dir === 'passei' ? 'out' : 'in';
    titulo = a.dir === 'passei' ? `Passei para ${nome}` : `Peguei de ${nome}`;
    linhas.push(shiftText(a.plantao));
    if (a.pagador === 'direto') status.push(['', a.dir === 'passei' ? 'O local paga direto ao colega' : 'O local paga direto a você']);
    else if (!d.aberto) status.push(['good', 'Quitado']);
    else {
      status.push([d.lado === 'receber' ? 'good' : 'bad', `${d.lado === 'receber' ? 'A receber' : 'A pagar'} ${money(d.aberto)}`]);
      if (d.pago) status.push(['', `Já pago ${money(d.pago)}`]);
    }
  } else {
    ic = 'swap'; titulo = `Troca com ${nome}`;
    linhas.push(a.meus.length ? `${nome} faz ${a.meus.length > 1 ? 'os meus' : 'o meu'}: ${listaTexto(a.meus)}` : `Plantão meu para ${nome}: a combinar`);
    linhas.push(a.facos.length ? `Eu faço: ${listaTexto(a.facos)}` : `Plantão que farei: a combinar`);
    if (pd) status.push(['warn', pd === 'devo' ? `Você deve ${nPlantoes(a.meus.length)}` : `Te deve ${nPlantoes(a.facos.length)}`]);
    else status.push(['good', a.baixa ? 'Devolução baixada' : 'Troca fechada']);
    if (a.meus.length && a.facos.length) {
      const m = horasDe(a.meus), f = horasDe(a.facos);
      status.push(['', `${a.meus.length} por ${a.facos.length}`]);
      status.push(m === f ? ['', `${fmtH(m)} de cada lado`] : ['warn', `Horas: você passa ${fmtH(m)}, faz ${fmtH(f)}`]);
    }
    if (d.total) status.push(d.aberto ? [d.lado === 'receber' ? 'good' : 'bad', `${d.lado === 'receber' ? 'A receber' : 'A pagar'} ${money(d.aberto)}`] : ['good', 'Diferença quitada']);
  }
  if (d.aberto && a.venc) { const late = a.venc < today(); status.push([late ? 'bad' : '', `${late ? 'Venceu' : 'Vence'} ${fmtDM(a.venc)}`]); }
  return `<div class="item acerto"><div class="avatar">${icon(ic)}</div><div class="grow">
    <div class="row between" style="margin:0"><b>${esc(titulo)}</b>${a.tipo === 'repasse' && a.pagador === 'entre' ? `<span class="val">${money(a.valor)}</span>` : ''}</div>
    ${linhas.map(l => `<div class="small muted">${esc(l)}</div>`).join('')}
    ${a.obs ? `<div class="small">${esc(a.obs)}</div>` : ''}
    <div class="row">${status.map(([c, s]) => `<span class="status ${c}">${esc(s)}</span>`).join('')}</div>
    <div class="row">
      ${d.aberto ? btn('pagar', d.lado === 'receber' ? 'Registrar recebimento' : 'Registrar pagamento', 'btn-sm btn-primary', `data-id="${a.id}"`) : ''}
      ${pd ? btn('devolucao', 'Definir devolução', 'btn-sm', `data-id="${a.id}"`) + btn('baixa', 'Dar baixa', 'btn-sm btn-ghost', `data-id="${a.id}"`) : ''}
      ${a.pags.length ? btn('desfazer-pag', 'Desfazer último pagamento', 'btn-sm btn-ghost', `data-id="${a.id}"`) : ''}
      ${btn('compartilhar-acerto', icon('out') + 'Compartilhar', 'btn-sm', `data-id="${a.id}"`)}
      ${btn('editar-acerto', 'Editar', 'btn-sm btn-ghost', `data-id="${a.id}"`)}
      ${btn('desfazer-acerto', a.tipo === 'troca' ? 'Desfazer troca' : 'Desfazer repasse', 'btn-sm btn-ghost btn-danger', `data-id="${a.id}"`)}
    </div></div></div>`;
}
/* Atalho para montar a mensagem de trocas e repasses de cada colega. */
function painelCompartilhar() {
  const gente = S.pessoas.filter(p => S.acertos.some(a => a.pessoa === p.id));
  if (!gente.length) return '';
  return `<section class="panel" style="margin-bottom:14px"><h3>Compartilhar com um colega</h3>
    <p class="small muted" style="margin:4px 0 10px">Monta uma mensagem com as trocas e os repasses combinados com a pessoa, pronta para o WhatsApp.</p>
    <div class="row">${gente.map(p => btn('compartilhar', esc(p.nome), 'btn-sm', `data-id="${p.id}"`)).join('')}</div></section>`;
}
function viewRepasses() {
  const f = UI.aba;
  const tabs = [['abertos','Em aberto'], ['repasse','Repasses'], ['troca','Trocas'], ['todos','Tudo']];
  const list = S.acertos.filter(a => f === 'todos' || (f === 'abertos' ? aberto(a) : a.tipo === f)).sort((a, b) => dataAcerto(b).localeCompare(dataAcerto(a)));
  const groups = {};
  list.forEach(a => (groups[monthOf(dataAcerto(a))] || (groups[monthOf(dataAcerto(a))] = [])).push(a));
  return `<div class="head"><div><h1>Repasses e trocas</h1><p>Quem fez o plantão de quem, e o que ficou combinado.</p></div>
    <div class="row">${btn('novo-passei', icon('out') + 'Passei')}${btn('novo-peguei', icon('in') + 'Peguei')}${btn('nova-troca', icon('swap') + 'Troca', 'btn-primary')}</div></div>
    ${painelCompartilhar()}
    <div class="filters" role="group" aria-label="Filtrar">${tabs.map(([k, n]) => `<button type="button" class="pill-btn" data-act="aba" data-id="${k}" aria-pressed="${f === k}">${n}</button>`).join('')}</div>
    ${Object.entries(groups).map(([m, l]) => `<section class="section"><h2 style="text-transform:capitalize">${esc(monthName(m))}</h2><div class="panel list">${l.map(acertoItem).join('')}</div></section>`).join('')
      || `<div class="panel">${emptyBox(f === 'abertos' ? 'Nada em aberto' : 'Nenhum registro', 'Use os botões acima quando passar, pegar ou trocar um plantão.')}</div>`}`;
}

/* ===== Receber ===== */
function personCard(g) {
  const net = cents(g.aReceber - g.aPagar), id = g.p.id;
  const line = a => {
    const d = divida(a), s = a.tipo === 'repasse' ? shiftText(a.plantao) : 'Diferença de troca · ' + textoAcerto(a);
    const late = a.venc && a.venc < today();
    return `<div class="item"><div class="grow"><div class="small"><b>${d.lado === 'receber' ? 'Te deve' : 'Você deve'}</b> · ${esc(s)}</div>
      <div class="small ${late ? 'bad' : 'muted'}">${d.pago ? `Pago ${money(d.pago)} de ${money(d.total)}` : a.venc ? '' : 'Sem data combinada'}${a.venc ? `${d.pago ? ' · ' : ''}${late ? 'venceu' : 'vence'} ${fmtDM(a.venc)}` : ''}</div></div>
      <div class="stack" style="align-items:flex-end;gap:6px"><span class="val ${d.lado === 'receber' ? 'good' : 'bad'}">${money(d.aberto)}</span>${btn('pagar', d.lado === 'receber' ? 'Recebi' : 'Paguei', 'btn-sm', `data-id="${a.id}"`)}</div></div>`;
  };
  const shiftLine = (a, k) => `<div class="item"><div class="grow"><div class="small"><b>${k === 'devo' ? `Você deve ${nPlantoes(a.meus.length)}` : `Te deve ${nPlantoes(a.facos.length)}`}</b></div><div class="small muted">${k === 'devo' ? 'Fez o seu em ' : 'Você fez o dele(a) em '}${esc(listaTexto(k === 'devo' ? a.meus : a.facos))}</div></div>${btn('devolucao', 'Combinar', 'btn-sm', `data-id="${a.id}"`)}</div>`;
  const hasMoney = g.aReceber || g.aPagar;
  return `<article class="panel person">
    <div class="person-head"><div class="avatar">${esc(initials(g.p.nome))}</div><div class="grow"><h3>${esc(g.p.nome)}</h3></div>
      ${hasMoney ? `<div class="val ${net > 0 ? 'good' : net < 0 ? 'bad' : ''}"><small>${net > 0 ? 'saldo: te deve' : net < 0 ? 'saldo: você deve' : 'saldo zerado'}</small>${money(Math.abs(net))}</div>` : '<span class="status warn">Plantão pendente</span>'}</div>
    <div class="list">${[...g.receber, ...g.pagar].map(line).join('')}${g.medeve.map(a => shiftLine(a, 'medeve')).join('')}${g.devo.map(a => shiftLine(a, 'devo')).join('')}</div>
    <div class="row">
      ${g.aReceber || g.medeve.length ? btn('cobrar', 'Mensagem de cobrança', 'btn-sm btn-primary', `data-id="${id}"`) : ''}
      ${g.aReceber && g.aPagar ? btn('compensar', `Compensar ${money(Math.min(g.aReceber, g.aPagar))}`, 'btn-sm', `data-id="${id}"`) : ''}
      ${hasMoney ? btn('quitar', 'Quitar tudo', 'btn-sm', `data-id="${id}"`) : ''}
    </div></article>`;
}
function viewReceber() {
  const now = monthOf(today()), sal = saldos();
  const colRec = sum(sal, g => g.aReceber), colPag = sum(sal, g => g.aPagar);
  const baixas = S.acertos.flatMap(a => divida(a).lado ? a.pags.map(p => ({...p, lado: divida(a).lado, nome: pessoa(a.pessoa).nome})) : []);
  const noMes = lado => sum(baixas.filter(b => b.lado === lado && !b.comp && monthOf(b.data) === now), b => b.valor);
  const meses = [...new Set(S.acertos.filter(a => divida(a).total).map(a => monthOf(dataAcerto(a))))].sort().reverse().slice(0, 12);
  const porMes = meses.map(m => {
    const list = S.acertos.filter(a => monthOf(dataAcerto(a)) === m), t = totais(list), saldo = cents(t.receber - t.pagar);
    const falta = sum(list, a => divida(a).aberto);
    return `<div class="item"><div class="grow"><b style="text-transform:capitalize">${esc(monthName(m))}</b>
      <div class="small"><span class="good">A seu favor ${money(t.receber)}</span> · <span class="bad">Você deve ${money(t.pagar)}</span></div>
      <div class="row"><span class="status ${falta ? 'warn' : 'good'}">${falta ? `Em aberto ${money(falta)}` : 'Tudo quitado'}</span></div></div>
      <div class="val ${saldo < 0 ? 'bad' : ''}">${money(saldo)}<div class="small muted">saldo</div></div></div>`;
  }).join('');
  const hist = baixas.sort((a, b) => b.data.localeCompare(a.data)).slice(0, 15);
  return `<div class="head"><div><h1>A receber</h1><p>Somente repasses e diferenças de troca. Salário não entra nas contas.</p></div></div>
    <section class="total">
      <div><div>Repasses a receber</div><div class="big">${money(colRec)}</div><div class="small" style="opacity:.8">Em ${MESES[Number(now.slice(5)) - 1]}: recebido ${money(noMes('receber'))} · pago ${money(noMes('pagar'))}</div></div>
      <dl><div><dt>Colegas te devem</dt><dd>${money(colRec)}</dd></div><div><dt>Você deve a colegas</dt><dd>− ${money(colPag)}</dd></div><div><dt>Saldo líquido</dt><dd>${money(cents(colRec - colPag))}</dd></div></dl>
    </section>
    <div class="cols even" style="margin-top:22px">
      <section class="stack"><h2>Quem te deve e a quem você deve</h2>${sal.map(personCard).join('') || `<div class="panel">${emptyBox('Tudo acertado', 'Quando houver repasse ou troca pendente, a pessoa aparece aqui.', btn('novo-peguei', 'Registrar plantão que peguei'))}</div>`}</section>
      <section class="stack"><h2>Repasses por mês</h2>
        <div class="panel list">${porMes || emptyBox('Sem repasses ainda', 'O mês de cada repasse é o da data do plantão.')}</div>
        ${hist.length ? `<h3>Últimos pagamentos</h3><div class="panel list">${hist.map(h => `<div class="item"><div class="grow"><b>${esc(h.nome)}</b><div class="small muted">${fmtDM(h.data)} · ${h.comp ? 'Compensação' : h.lado === 'receber' ? 'Colega te pagou' : 'Você pagou'}</div></div><span class="val ${h.lado === 'pagar' ? 'bad' : 'good'}">${h.lado === 'pagar' ? '− ' : ''}${money(h.valor)}</span></div>`).join('')}</div>` : ''}
      </section>
    </div>`;
}

/* ===== Vínculos ===== */
/* Versão do app Android e último erro de widget (ajuda a saber qual APK está instalado). */
function infoApp() {
  let ver = '', erro = '';
  try { ver = window.AndroidBridge?.versao?.() || ''; erro = window.AndroidBridge?.erroWidget?.() || ''; } catch (e) { /* fora do app */ }
  if (!ver) return '';
  return `<p class="small muted" style="margin-top:18px;text-align:center">App Escala, versão ${esc(ver)}${erro ? `<br>Último erro de widget: ${esc(erro)}` : ''}</p>`;
}
function painelLembretes() {
  const L = S.lembretes, app = !!window.AndroidBridge?.widgetData;
  let perm = true; try { if (app && AndroidBridge.permissaoNotificacoes) perm = !!AndroidBridge.permissaoNotificacoes(); } catch (e) { /* segue */ }
  const regras = L.regras.map(r => `<div class="item"><div class="avatar">${icon('bell')}</div><div class="grow"><b>${esc(quandoRegra(r))}</b><div class="small muted">${r.v ? esc(vinc(r.v)?.nome || 'Local removido') : 'Todos os locais'}${r.titulo || r.msg ? ' · texto personalizado' : ''}</div><div class="row">${btn('editar-lembrete', 'Editar', 'btn-sm', `data-id="${r.id}"`)}${btn('excluir-lembrete', 'Excluir', 'btn-sm btn-ghost btn-danger', `data-id="${r.id}"`)}</div></div></div>`).join('');
  return `<section class="panel stack" style="margin-top:22px"><div class="row between"><h2>Lembretes de plantão</h2><span class="status ${L.on ? 'good' : ''}">${L.on ? 'Ligados' : 'Desligados'}</span></div>
    <p class="small muted">${app ? 'Avisos do aplicativo antes de cada plantão, com o texto que você quiser.' : 'Os avisos tocam no aplicativo Android. Aqui você só monta as regras, que vão junto no backup.'}</p>
    ${L.on && app && !perm ? `<div class="alert bad">${icon('alert')}<div class="grow">O Android está bloqueando as notificações da Escala.<div class="row">${btn('pedir-notif', 'Permitir notificações', 'btn-sm btn-primary')}</div></div></div>` : ''}
    <div class="list">${regras || emptyBox('Nenhum lembrete', 'Crie um aviso, por exemplo: 2 horas antes ou na véspera às 20:00.')}</div>
    <div class="row">${btn('novo-lembrete', icon('plus') + 'Novo lembrete', 'btn-sm')}${btn('lembretes-ativar', L.on ? 'Desligar lembretes' : 'Ligar lembretes', L.on ? 'btn-sm btn-ghost' : 'btn-sm btn-primary')}${app && L.on ? btn('testar-notif', 'Testar aviso', 'btn-sm btn-ghost') : ''}</div></section>`;
}
function viewVinculos() {
  const mes = monthOf(today());
  const cards = S.vinculos.map(v => {
    const c = resumo(v, mes);
    const vals = ['SD','SN','M','T','P24'].filter(k => v.valores[k]).map(k => `<span class="status">${TURNOS[k].cod} · ${money(v.valores[k])}</span>`).join('');
    return `<article class="vcard v${v.cor}"><header><h3>${esc(v.nome)}</h3><b>${esc(sigla(v))}</b></header><div class="body">
      <div class="kv"><span>Contrato</span><span>${esc(v.tipo || '—')}</span></div>
      ${vals ? `<div class="small muted">Valor usual do repasse</div><div class="values">${vals}</div>` : ''}
      <div class="kv"><span>Neste mês</span><span>${c.qtd} plantões · ${fmtH(c.horas)}</span></div>
      <div class="kv"><span>Repasses do mês</span><span><span class="good">+ ${money(c.receber)}</span> · <span class="bad">− ${money(c.pagar)}</span></span></div>
      <div class="row">${btn('escala', 'Gerar escala', 'btn-sm btn-primary', `data-id="${v.id}"`)}${btn('editar-vinculo', 'Editar', 'btn-sm', `data-id="${v.id}"`)}${btn('excluir-vinculo', 'Excluir', 'btn-sm btn-ghost btn-danger', `data-id="${v.id}"`)}</div>
    </div></article>`;
  }).join('');
  const people = S.pessoas.map(p => `<div class="item"><div class="avatar">${esc(initials(p.nome))}</div><div class="grow"><b>${esc(p.nome)}</b><div class="small muted">${esc(p.tel || 'Sem telefone')}</div></div>${S.acertos.some(a => a.pessoa === p.id) ? btn('compartilhar', 'Compartilhar', 'btn-sm btn-ghost', `data-id="${p.id}"`) : ''}${btn('editar-pessoa', 'Editar', 'btn-sm btn-ghost', `data-id="${p.id}"`)}</div>`).join('');
  return `<div class="head"><div><h1>Vínculos</h1><p>Cada local com sua cor e seus valores usuais de repasse.</p></div>${btn('novo-vinculo', icon('plus') + 'Novo vínculo', 'btn-primary')}</div>
    ${cards ? `<div class="vgrid">${cards}</div>` : `<div class="panel">${emptyBox('Nenhum vínculo ainda', 'Hospital, UPA, clínica, cooperativa: cadastre quantos precisar.', btn('novo-vinculo', 'Cadastrar vínculo', 'btn-primary'))}</div>`}
    ${painelLembretes()}
    <div class="cols even" style="margin-top:22px">
      <section class="panel"><div class="row between"><h2>Colegas</h2>${btn('nova-pessoa', 'Adicionar', 'btn-sm')}</div><div class="list">${people || emptyBox('Sem colegas', 'Eles são criados quando você registra um repasse ou troca.')}</div></section>
      <section class="panel stack"><h2>Seus dados</h2><p class="small muted">${Store.mode === 'db' ? 'Ficam salvos na sua conta e são privados: quem abrir este link vê apenas os próprios dados.' : 'Ficam salvos só neste navegador. Baixe um backup de vez em quando.'}</p>
        <div class="row">${btn('backup', icon('down') + 'Backup')}${btn('apagar-tudo', 'Apagar tudo', 'btn-ghost btn-danger')}</div></section>
    </div>${infoApp()}`;
}
const VIEWS = {inicio: viewInicio, agenda: viewAgenda, repasses: viewRepasses, receber: viewReceber, vinculos: viewVinculos};
