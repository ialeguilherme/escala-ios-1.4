/* ===== Folha de formulário e avisos ===== */
const dlg = $('#sheet');
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3600); }
function closeSheet() { if (dlg.open) dlg.close(); }
function openSheet({title, body, submit, cls = 'btn-primary', onSubmit, mount, extra = ''}) {
  dlg.innerHTML = `<form novalidate>
    <div class="sheet-head"><h2 id="sheet-title" tabindex="-1" autofocus>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Fechar">${icon('x')}</button></div>
    <div class="sheet-body">${body}<p class="err" role="alert" hidden></p></div>
    ${submit ? `<div class="sheet-foot">${extra}<button type="button" class="btn" data-close>Cancelar</button><button type="submit" class="btn ${cls}">${esc(submit)}</button></div>` : ''}
  </form>`;
  const form = $('form', dlg);
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!submit) return;
    const r = onSubmit(form);
    if (typeof r === 'string') { const p = $('.err', form); p.textContent = r; p.hidden = false; p.scrollIntoView({block:'nearest'}); }
    else if (r !== false) closeSheet();
  });
  $$('[data-close]', form).forEach(b => b.addEventListener('click', closeSheet));
  if (!dlg.open) dlg.showModal();
  mount?.(form);
  $('#sheet-title', form).focus({preventScroll: true});
  $('.sheet-body', form).scrollTop = 0;
}
function confirmSheet(title, text, label, run, danger = true) {
  openSheet({title, body: `<p>${esc(text)}</p>`, submit: label, cls: danger ? 'btn-danger solid' : 'btn-primary', onSubmit: run});
}
/* Aviso em janela por cima do formulário aberto (alert() não funciona aqui). */
function popup(titulo, texto) {
  const d = $('#alerta');
  d.innerHTML = `<div class="alerta-corpo">${icon('alert')}<h3 id="alerta-t">${esc(titulo)}</h3><p id="alerta-m">${esc(texto)}</p><button type="button" class="btn btn-primary btn-block">Entendi</button></div>`;
  const ok = $('button', d); ok.onclick = () => d.close();
  if (!d.open) d.showModal();
  ok.focus();
}
/* Choque de horário: mostra a janela e devolve o texto para o aviso dentro do formulário. */
function avisoChoque(dia, q) { const m = msgChoque(dia, q); popup('Horário em choque', m); return m; }
function avisoBloqueio(dia, b) { const m = msgBloqueio(dia, b); popup('Dia bloqueado', m); return m; }
function commit(msg) { UI.desfazer = null; save(); render(); if (msg) toast(msg); }
async function copyText(area) {
  try { await navigator.clipboard.writeText(area.value); toast('Texto copiado'); }
  catch (e) { area.focus(); area.select(); toast('Texto selecionado. Copie pelo menu do aparelho.'); }
}

/* ===== Peças de formulário ===== */
const field = (label, name, input, hint = '') => `<div class="field"><label for="f-${name}">${label}</label>${input}${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
const inp = (name, value = '', attrs = 'type="text"') => `<input id="f-${name}" name="${name}" value="${esc(value)}" ${attrs}>`;
const moneyField = (label, name, value, hint) => field(label, name, inp(name, moneyInput(value), 'type="text" inputmode="decimal" placeholder="0,00" autocomplete="off"'), hint);
const select = (name, options, sel) => `<select id="f-${name}" name="${name}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const seg = (legend, name, options, sel, cls = '') => `<fieldset><legend class="legend">${legend}</legend><div class="seg ${cls}">${options.map(([v, html, aria]) => `<label ${aria ? `title="${esc(aria)}"` : ''}><input type="radio" name="${name}" id="f-${name}-${v}" value="${v}" ${v === sel ? 'checked' : ''} ${aria ? `aria-label="${esc(aria)}"` : ''}><span>${html}</span></label>`).join('')}</div></fieldset>`;
const defaultVinc = () => (UI.filtro && (vinc(UI.filtro) || UI.filtro === 'avulso')) ? UI.filtro : S.vinculos[0]?.id || 'avulso';
const vincById = id => vinc(id) || AVULSO;

/* Local + turno + horário, com preenchimento automático. */
function shiftFields(px, p) {
  const vId = p ? (vinc(p.v) ? p.v : 'avulso') : defaultVinc(), v = vincById(vId);
  const turno = p?.turno || 'SD', h = p || turnoHoras(turno, v);
  return seg('Local', px + 'v', [...S.vinculos, AVULSO].map(x => [x.id, `<span class="dot v${x.cor}"></span>${esc(sigla(x))}`]), vId)
    + seg('Qual plantão?', px + 'turno', Object.entries(TURNOS).map(([k, t]) => [k, esc(t.nome)]), turno)
    + `<div class="two">${field('Entrada', px + 'ini', inp(px + 'ini', h.ini, 'type="time"'))}${field('Saída', px + 'fim', inp(px + 'fim', h.fim, 'type="time"'))}</div>`;
}
function wireShiftFields(form, px, after) {
  const el = n => form.elements[px + n];
  form.addEventListener('change', e => {
    if (e.target.name !== px + 'v' && e.target.name !== px + 'turno') return;
    const v = vincById(el('v').value), t = el('turno').value;
    if (t !== 'OU' || e.target.name === px + 'turno') { const h = turnoHoras(t, v); el('ini').value = h.ini; el('fim').value = h.fim; }
    after?.();
  });
}
function readShift(form, px) {
  const el = n => form.elements[px + n];
  const o = {v: el('v').value === 'avulso' ? '' : el('v').value, turno: el('turno').value, ini: el('ini').value, fim: el('fim').value};
  if (!isTime(o.ini) || !isTime(o.fim)) return 'Informe o horário de entrada e saída.';
  return o;
}
function newShift(o, data, extra = {}) {
  const p = {id: uid(), v: o.v, data, turno: o.turno, ini: o.ini, fim: o.fim, valor: 0, extra: false, obs: '', origem: '', ...extra};
  S.plantoes.push(p); return p;
}
function personFields(current) {
  return field('Colega', 'pessoa', inp('pessoa', current ? pessoa(current).nome : '', 'type="text" list="lista-pessoas" autocomplete="off" placeholder="Nome de quem combinou"') + `<datalist id="lista-pessoas">${S.pessoas.map(p => `<option value="${esc(p.nome)}">`).join('')}</datalist>`)
    + field('WhatsApp (opcional)', 'tel', inp('tel', current ? pessoa(current).tel : '', 'type="tel" placeholder="(11) 90000-0000"'));
}
function readPerson(form) {
  const nome = form.elements.pessoa.value.trim(), tel = form.elements.tel.value.trim();
  if (!nome) return null;
  let p = S.pessoas.find(x => x.nome.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'));
  if (!p) { p = {id: uid(), nome, tel}; S.pessoas.push(p); }
  else if (tel) p.tel = tel;
  return p;
}
function wirePerson(form) {
  form.elements.pessoa.addEventListener('change', () => { const p = S.pessoas.find(x => x.nome === form.elements.pessoa.value); if (p) form.elements.tel.value = p.tel; });
}
function myShiftOptions(selected) {
  const t = today(), from = addDays(t, -60);
  const l = S.plantoes.filter(p => p.id === selected || (!cedido(p) && p.data >= from));
  const fut = l.filter(p => p.data >= t).sort(byTime), past = l.filter(p => p.data < t).sort(byTime).reverse();
  return [...fut, ...past].map(p => [p.id, shiftText(p.id)]);
}
const conflictNote = dates => { const a = alertas().find(x => x.tipo === 'bad' && dates.includes(x.data)); return a ? '. Atenção: ' + a.texto.toLowerCase() : ''; };

/* ===== Plantão ===== */
function formPlantao(p, dia) {
  const picked = new Set([dia || UI.dia]);
  let mes = monthOf(dia || UI.dia);
  openSheet({
    title: p ? 'Editar plantão' : 'Novo plantão', submit: p ? 'Salvar plantão' : 'Lançar',
    body: shiftFields('', p)
      + (p ? field('Data', 'data', inp('data', p.data, 'type="date"'))
           : `<fieldset><legend class="legend">Dias (toque em quantos quiser)</legend><div id="picker" class="stack"></div></fieldset>`)
      + field('Observação (opcional)', 'obs', inp('obs', p?.obs || '', 'type="text" placeholder="Setor, cobertura, etc."')),
    mount(form) {
      wireShiftFields(form, '');
      const box = $('#picker', form);
      if (!box) return;
      const draw = () => {
        const first = mes + '-01', blanks = toDate(first).getDay();
        box.innerHTML = `<div class="cal-bar" style="margin:0"><button type="button" class="icon-btn" data-pm="-1" aria-label="Mês anterior">${icon('left')}</button><h3 style="text-transform:capitalize">${monthName(mes)}</h3><button type="button" class="icon-btn" data-pm="1" aria-label="Próximo mês">${icon('right')}</button></div>
          <div class="mini">${DOW.map(d => `<span>${d[0].toUpperCase()}</span>`).join('')}${'<span></span>'.repeat(blanks)}${Array.from({length: daysIn(mes)}, (_, i) => { const d = `${mes}-${pad(i + 1)}`; return `<button type="button" data-pick="${d}" aria-pressed="${picked.has(d)}" aria-label="${fmtLong(d)}" class="${S.plantoes.some(x => x.data === d) ? 'has' : ''}">${i + 1}</button>`; }).join('')}</div>
          <span class="hint">${picked.size} dia(s) selecionado(s). O ponto indica que já há plantão.</span>`;
      };
      box.addEventListener('click', e => {
        const m = e.target.closest('[data-pm]'), d = e.target.closest('[data-pick]');
        if (m) { mes = addMonths(mes, +m.dataset.pm); draw(); $(`[data-pm="${m.dataset.pm}"]`, box).focus(); }
        if (d) { const k = d.dataset.pick; picked.has(k) ? picked.delete(k) : picked.add(k); draw(); $(`[data-pick="${k}"]`, box).focus(); }
      });
      draw();
    },
    onSubmit(form) {
      const o = readShift(form, ''); if (typeof o === 'string') return o;
      o.obs = form.elements.obs.value.trim();
      let dates;
      if (p) { const data = form.elements.data.value; if (!isDate(data)) return 'Informe a data.'; dates = [data]; }
      else { dates = [...picked].sort(); if (!dates.length) return 'Escolha pelo menos um dia.'; }
      const aceitos = [];
      for (const d of dates) {
        const cand = {data: d, ini: o.ini, fim: o.fim, turno: o.turno, v: o.v};
        const bl = (!p || p.data !== d) && bloqueio(cand); if (bl) return avisoBloqueio(d, bl);
        const c = choque(cand, p ? new Set([p.id]) : null, aceitos);
        if (c) return avisoChoque(d, c);
        aceitos.push({data: d, ini: o.ini, fim: o.fim, turno: o.turno, v: o.v});
      }
      if (p) Object.assign(plantao(p.id) || {}, o, {data: dates[0]});
      else dates.forEach(d => newShift(o, d, {obs: o.obs}));
      UI.dia = dates[0]; UI.mes = monthOf(dates[0]); reindex();
      commit((p ? 'Plantão salvo' : dates.length > 1 ? `${dates.length} plantões lançados` : 'Plantão lançado') + conflictNote(dates));
    }
  });
}

/* ===== Escala: escolher o plantão e marcar no calendário ===== */
const PADROES = [['2','12x36 (dia sim, dia não)'],['3','12x60 ou 24x48 (a cada 3 dias)'],['4','24x72 (a cada 4 dias)'],['sem','Dias fixos da semana'],['n','A cada quantos dias eu escolher']];
function formEscala(vId) {
  const t = today(), marks = new Map(), tocado = {de: false, ate: false};
  let mes = route() === 'agenda' ? UI.mes : monthOf(t);
  const fimDe = d => `${monthOf(d)}-${pad(daysIn(monthOf(d)))}`;
  const inicioDe = m => m === monthOf(t) ? t : m + '-01';
  const keep = UI.filtro; if (vId) UI.filtro = vId;
  const fields = shiftFields('', null); UI.filtro = keep;
  const chave = (d, o) => [d, o.v, o.turno, o.ini, o.fim].join('|');
  const jaTem = (d, o) => S.plantoes.some(p => p.data === d && (p.v === o.v || (!vinc(p.v) && !o.v)) && p.turno === o.turno && p.ini === o.ini);
  const rotulo = o => `${codOf(o)} ${sigla(vincById(o.v))}`;
  openSheet({
    title: 'Gerar escala', submit: 'Salvar escala',
    body: `<p class="muted">Escolha o plantão e toque nos dias do calendário. Para outro turno ou local, troque a escolha e continue marcando.</p>`
      + fields
      + `<fieldset><legend class="legend">Marque os dias</legend><div id="cal-escala" class="stack"></div><p class="hint" id="aviso-escala" role="status"></p></fieldset>`
      + `<details class="box"><summary>Preencher um padrão automaticamente (12x36, 24x72…)</summary><div class="stack">
          ${field('Padrão', 'padrao', select('padrao', PADROES, '2'))}
          <fieldset id="wd-box"><legend class="legend">Dias da semana</legend><div class="seg">${DOW.map((d, i) => `<label><input type="checkbox" name="wd" id="f-wd${i}" value="${i}"><span>${d}</span></label>`).join('')}</div></fieldset>
          <div id="n-box">${field('Repetir a cada (dias)', 'n', inp('n', '5', 'type="number" min="1" max="60" inputmode="numeric"'))}</div>
          <div class="two">${field('Primeiro plantão', 'de', inp('de', inicioDe(mes), 'type="date"'))}${field('Até', 'ate', inp('ate', fimDe(mes + '-01'), 'type="date"'))}</div>
          <button type="button" class="btn" id="aplicar">Marcar no calendário</button></div></details>`
      + `<div class="alert" id="resumo-escala" aria-live="polite"></div>`,
    mount(form) {
      const box = $('#cal-escala', form), aviso = $('#aviso-escala', form);
      const atual = () => readShift(form, '');
      const draw = () => {
        const first = mes + '-01', blanks = toDate(first).getDay(), lista = [...marks.values()];
        const dias = Array.from({length: daysIn(mes)}, (_, i) => {
          const d = `${mes}-${pad(i + 1)}`;
          const novos = lista.filter(m => m.data === d), antigos = S.plantoes.filter(p => p.data === d);
          const desc = [...novos.map(m => 'marcado ' + rotulo(m)), ...antigos.map(p => 'já lançado ' + rotulo(p))].join(', ');
          return `<button type="button" data-dm="${d}" aria-pressed="${novos.length > 0}" aria-label="${esc(fmtLong(d) + (desc ? ': ' + desc : ''))}" class="${d === t ? 'hoje' : ''}"><b>${i + 1}</b>${antigos.slice(0, 2).map(p => `<span class="chip ja v${vOf(p).cor}">${esc(codOf(p))}</span>`).join('')}${novos.map(m => `<span class="chip v${vincById(m.v).cor}">${esc(codOf(m))}</span>`).join('')}</button>`;
        }).join('');
        box.innerHTML = `<div class="cal-bar" style="margin:0"><button type="button" class="icon-btn" data-em="-1" aria-label="Mês anterior">${icon('left')}</button><h3 style="text-transform:capitalize">${monthName(mes)}</h3><button type="button" class="icon-btn" data-em="1" aria-label="Próximo mês">${icon('right')}</button></div>
          <div class="escala">${DOW.map(d => `<span class="dsem">${d[0].toUpperCase()}</span>`).join('')}${'<span></span>'.repeat(blanks)}${dias}</div>
          <span class="hint">Cor cheia: marcado agora. Contorno: já está na sua agenda.</span>`;
        const grupos = {};
        lista.forEach(m => { const k = `${rotulo(m)} (${m.ini} às ${m.fim})`; (grupos[k] || (grupos[k] = [])).push(m.data); });
        $('#resumo-escala', form).innerHTML = lista.length
          ? `<div class="stack" style="gap:6px"><b>${lista.length} plantão(ões) marcado(s)</b>${Object.entries(grupos).map(([k, ds]) => `<span>${esc(k)}: ${ds.sort().map(fmtDM).join(', ')}</span>`).join('')}<div><button type="button" class="btn btn-sm" id="limpar">Limpar marcações</button></div></div>`
          : '<span>Nenhum dia marcado ainda.</span>';
        $('[type="submit"]', form).textContent = lista.length ? `Salvar ${lista.length} plantão(ões)` : 'Salvar escala';
      };
      box.addEventListener('click', e => {
        const nav = e.target.closest('[data-em]'), dia = e.target.closest('[data-dm]');
        if (nav) {
          mes = addMonths(mes, +nav.dataset.em);
          if (!tocado.de) form.elements.de.value = inicioDe(mes);
          if (!tocado.ate) form.elements.ate.value = fimDe(form.elements.de.value || mes + '-01');
          aviso.textContent = ''; draw(); $(`[data-em="${nav.dataset.em}"]`, box).focus({preventScroll: true});
        }
        if (dia) {
          const o = atual(), d = dia.dataset.dm; let q, bl;
          if (typeof o === 'string') { aviso.textContent = o; return; }
          const k = chave(d, o);
          if (marks.has(k)) { marks.delete(k); aviso.textContent = `${fmtDM(d)}: ${rotulo(o)} desmarcado.`; }
          else if (jaTem(d, o)) aviso.textContent = `${fmtDM(d)} já tem ${rotulo(o)} na agenda.`;
          else if ((bl = bloqueio({...o, data: d}))) aviso.textContent = avisoBloqueio(d, bl);
          else if ((q = choque({...o, data: d}, null, [...marks.values()]))) aviso.textContent = avisoChoque(d, q);
          else {
            marks.set(k, {...o, data: d}); aviso.textContent = `${fmtDM(d)}: ${rotulo(o)} marcado.`;
            form.elements.de.value = d; tocado.de = true;
            if (!tocado.ate) form.elements.ate.value = fimDe(d);
          }
          draw(); $(`[data-dm="${d}"]`, box).focus({preventScroll: true});
        }
      });
      $('#resumo-escala', form).addEventListener('click', e => { if (e.target.closest('#limpar')) { marks.clear(); aviso.textContent = 'Marcações limpas.'; draw(); } });
      const campos = () => { const v = form.elements.padrao.value; $('#wd-box', form).hidden = v !== 'sem'; $('#n-box', form).hidden = v !== 'n'; };
      form.elements.padrao.addEventListener('change', campos); campos();
      form.elements.de.addEventListener('change', () => { tocado.de = true; if (!tocado.ate && isDate(form.elements.de.value)) form.elements.ate.value = fimDe(form.elements.de.value); });
      form.elements.ate.addEventListener('change', () => tocado.ate = true);
      $('#aplicar', form).addEventListener('click', () => {
        const o = atual(), de = form.elements.de.value, ate = form.elements.ate.value, padrao = form.elements.padrao.value;
        if (typeof o === 'string') { aviso.textContent = o; return; }
        const wd = $$('[name="wd"]:checked', form).map(x => +x.value), passo = padrao === 'n' ? parseInt(form.elements.n.value, 10) : +padrao;
        let novos = 0, pulados = 0, bloq = 0;
        if (isDate(de) && isDate(ate) && ate >= de && diffDays(de, ate) <= 400)
          for (let d = de, i = 0; d <= ate; d = addDays(d, 1), i++)
            if ((padrao === 'sem' ? wd.includes(toDate(d).getDay()) : passo >= 1 && i % passo === 0) && !jaTem(d, o) && !marks.has(chave(d, o))) {
              if (bloqueio({...o, data: d})) bloq++;
              else if (choque({...o, data: d}, null, [...marks.values()])) pulados++;
              else { marks.set(chave(d, o), {...o, data: d}); novos++; }
            }
        const partes = [];
        if (pulados) partes.push(`${pulados} dia(s) por choque de horário com outro plantão`);
        if (bloq) partes.push(`${bloq} dia(s) bloqueado(s)`);
        const nota = partes.length ? ` Ficaram de fora: ${partes.join(' e ')}.` : '';
        aviso.textContent = novos ? `${novos} dia(s) marcado(s).${nota} Toque em um dia para desmarcar.` : (nota.trim() || 'Nenhum dia novo. Confira as datas, o padrão e os dias da semana.');
        if (novos) { mes = monthOf(de); form.elements.de.value = de; }
        draw(); aviso.scrollIntoView({block: 'nearest'});
        if (partes.length) popup('Dias que ficaram de fora', `Não foram marcados: ${partes.join(' e ')}.`);
      });
      wireShiftFields(form, '');
      draw();
    },
    onSubmit() {
      if (!marks.size) return 'Marque pelo menos um dia no calendário.';
      const lista = [...marks.values()].filter(m => !jaTem(m.data, m)).sort((a, b) => a.data.localeCompare(b.data));
      if (!lista.length) return 'Esses plantões já estão na agenda.';
      const ok = [];
      for (const m of lista) { const bl = bloqueio(m); if (bl) return avisoBloqueio(m.data, bl); const c = choque(m, null, ok); if (c) return avisoChoque(m.data, c); ok.push(m); }
      lista.forEach(({data, ...o}) => newShift(o, data));
      UI.mes = monthOf(lista[0].data); UI.dia = lista[0].data; reindex();
      commit(`${lista.length} plantão(ões) salvos na agenda` + conflictNote(lista.map(m => m.data)));
      if (route() !== 'agenda') location.hash = 'agenda';
    }
  });
}

/* ===== Repasse ===== */
const EXPLICA = {
  'passei-entre':'Você paga o valor combinado ao colega. Entra no que você deve.',
  'passei-direto':'O local paga direto ao colega. Não há dinheiro entre vocês.',
  'peguei-entre':'O colega paga o valor combinado a você. Entra no que você tem a receber.',
  'peguei-direto':'O local paga direto a você. Não há dinheiro entre vocês.'
};
function formRepasse({dir = 'passei', plantaoId = '', a = null} = {}) {
  const orig = plantaoId ? plantao(plantaoId) : null;
  const opts = a ? [] : myShiftOptions(plantaoId);
  const first = plantaoId || opts[0]?.[0] || '__novo';
  const defVal = (orig ? vincById(orig.v).valores[orig.turno] : vincById(defaultVinc()).valores.SD) || 0;
  openSheet({
    title: a ? 'Editar repasse' : 'Registrar repasse', submit: a ? 'Salvar repasse' : 'Registrar',
    body: (a ? `<p><b>${a.dir === 'passei' ? 'Você passou' : 'Você pegou'}:</b> ${esc(shiftText(a.plantao))}</p>`
      : seg('O que aconteceu?', 'dir', [['passei', 'Passei meu plantão'], ['peguei', 'Peguei de um colega']], dir)
        + `<div id="qual">${field('Qual plantão você passou?', 'qual', select('qual', [...opts, ['__novo', 'Outro plantão (informar abaixo)']], first))}</div>`
        + `<fieldset class="box" id="novo-turno"><legend class="legend">Plantão</legend>${shiftFields('s_', null)}${field('Data', 's_data', inp('s_data', UI.dia, 'type="date"'))}</fieldset>`)
      + personFields(a?.pessoa)
      + seg('Como o dinheiro anda?', 'pagador', [['entre', 'Acerto entre nós'], ['direto', 'Local paga direto']], a?.pagador || 'entre')
      + `<p class="hint" id="explica"></p>`
      + `<div id="val-box">${moneyField('Valor do repasse', 'valor', a ? a.valor : defVal)}</div>`
      + `<div id="entre" class="stack">${field('Data combinada para o pagamento (opcional)', 'venc', inp('venc', a?.venc || '', 'type="date"'))}${a ? '' : '<label class="check"><input type="checkbox" name="pago" id="f-pago">Já foi pago</label>'}</div>`
      + field('Observação (opcional)', 'obs', inp('obs', a?.obs || '')),
    mount(form) {
      let touched = !!a;
      form.elements.valor.addEventListener('input', () => touched = true);
      const upd = () => {
        const d = a ? a.dir : form.elements.dir.value, pg = form.elements.pagador.value;
        $('#explica', form).textContent = EXPLICA[`${d}-${pg}`];
        $('#entre', form).hidden = $('#val-box', form).hidden = pg !== 'entre';
        if (a) return;
        const novo = d === 'peguei' || form.elements.qual.value === '__novo';
        $('#qual', form).hidden = d !== 'passei'; $('#novo-turno', form).hidden = !novo;
        if (!touched) {
          const p = !novo && plantao(form.elements.qual.value);
          const val = p ? vincById(p.v).valores[p.turno] : vincById(form.elements.s_v.value).valores[form.elements.s_turno.value];
          form.elements.valor.value = moneyInput(val);
        }
      };
      if (!a) wireShiftFields(form, 's_');
      wirePerson(form); form.addEventListener('change', upd); upd();
    },
    onSubmit(form) {
      const pagador = form.elements.pagador.value, venc = form.elements.venc.value;
      const valor = pagador === 'entre' ? parseMoney(form.elements.valor.value) : 0;
      if (Number.isNaN(valor) || (pagador === 'entre' && !valor)) return 'Informe o valor do repasse, como 350,00.';
      if (!form.elements.pessoa.value.trim()) return 'Informe o nome do colega.';
      const d = a ? a.dir : form.elements.dir.value;
      let shift = null, novo = null;
      if (!a) {
        if (d === 'passei' && form.elements.qual.value !== '__novo') shift = plantao(form.elements.qual.value);
        if (!shift) {
          novo = readShift(form, 's_'); if (typeof novo === 'string') return novo;
          novo.data = form.elements.s_data.value; if (!isDate(novo.data)) return 'Informe a data do plantão.';
          if (d === 'peguei') { const bl = bloqueio(novo); if (bl) return avisoBloqueio(novo.data, bl); const c = choque(novo); if (c) return avisoChoque(novo.data, c); }
        } else if (cedido(shift)) return 'Esse plantão já foi passado ou trocado.';
      } else if (pagador === 'entre' && valor < divida(a).pago) return `Já há ${money(divida(a).pago)} pagos. O valor não pode ser menor.`;
      const antes = JSON.stringify(S), person = readPerson(form);
      if (a) {
        const x = S.acertos.find(i => i.id === a.id); if (!x) return 'Este repasse não existe mais.';
        Object.assign(x, {pessoa: person.id, valor, pagador, venc: pagador === 'entre' ? venc : '', obs: form.elements.obs.value.trim()});
        if (pagador === 'direto') x.pags = [];
      } else {
        const id = uid();
        if (!shift) {
          shift = newShift(novo, novo.data, {origem: d === 'peguei' ? id : ''});
        }
        const pago = pagador === 'entre' && form.elements.pago.checked;
        S.acertos.push({id, tipo: 'repasse', dir: d, pessoa: person.id, plantao: shift.id, valor, pagador, venc: pagador === 'entre' ? venc : '', pags: pago ? [{data: today(), valor}] : [], obs: form.elements.obs.value.trim(), criado: today()});
      }
      reindex(); commit(a ? 'Repasse salvo' : 'Repasse registrado' + conflictNote([shift.data]));
      if (!a) oferecerDesfazer(antes, 'Repasse registrado.', 'Desfazer repasse', 'Repasse desfeito');
    }
  });
}

/* ===== Troca: vários plantões de cada lado (ex.: 1 de 24h por 2 de 12h) ===== */
function formTroca({plantaoId = '', a = null} = {}) {
  const jaMeus = a?.meus || [], jaFacos = a?.facos || [];
  const opcoes = myShiftOptions(plantaoId).filter(([i]) => !jaMeus.includes(i) && !(a && plantao(i).origem === a.id));
  let n = 0;
  const locais = [...S.vinculos, AVULSO].map(x => [x.id, sigla(x)]);
  const linhaHtml = f => { const k = ++n; return `<div class="troca-linha" data-row>
      <div class="two"><div class="field"><label for="r${k}-v">Local</label>${select('r' + k + '-v', locais, f.v).replace('<select ', '<select data-f="v" ')}</div>
      <div class="field"><label for="r${k}-turno">Plantão</label>${select('r' + k + '-turno', Object.entries(TURNOS).map(([c, t]) => [c, t.nome]), f.turno).replace('<select ', '<select data-f="turno" ')}</div></div>
      <div class="three"><div class="field"><label for="r${k}-data">Data</label><input id="r${k}-data" data-f="data" type="date" value="${esc(f.data || '')}"></div>
      <div class="field"><label for="r${k}-ini">Entrada</label><input id="r${k}-ini" data-f="ini" type="time" value="${esc(f.ini)}"></div>
      <div class="field"><label for="r${k}-fim">Saída</label><input id="r${k}-fim" data-f="fim" type="time" value="${esc(f.fim)}"></div></div>
      <div><button type="button" class="btn btn-sm btn-ghost btn-danger" data-rm>Remover este plantão</button></div></div>`; };
  const padrao = (turno, p) => {
    const v = vincById(p ? (vinc(p.v) ? p.v : 'avulso') : defaultVinc()), h = p && turno === p.turno ? p : turnoHoras(turno, v);
    return {v: v.id, turno, ini: h.ini, fim: h.fim, data: ''};
  };
  openSheet({
    title: a ? 'Troca de plantão' : 'Nova troca', submit: 'Salvar troca',
    body: personFields(a?.pessoa)
      + `<fieldset class="box"><legend class="legend">Meus plantões que o colega vai fazer</legend>`
      + (jaMeus.length ? `<p>${esc(listaTexto(jaMeus))}</p>` : '')
      + (opcoes.length ? `<span class="hint">${jaMeus.length ? 'Adicionar outros:' : 'Marque um ou mais. Sem marcar, fica a combinar.'}</span><div class="checks">${opcoes.map(([i, t]) => `<label class="check"><input type="checkbox" name="meu" id="f-meu-${i}" value="${i}" ${i === plantaoId ? 'checked' : ''}>${esc(t)}</label>`).join('')}</div>` : (jaMeus.length ? '' : '<p class="muted">Você não tem plantões próximos para trocar. Fica a combinar.</p>'))
      + `</fieldset>`
      + `<fieldset class="box"><legend class="legend">Plantões do colega que eu vou fazer</legend>`
      + (jaFacos.length ? `<p>${esc(listaTexto(jaFacos))}</p>` : '')
      + `<div id="linhas" class="stack"></div><p class="muted" id="sem-linhas">Nenhum informado: fica a combinar.</p>`
      + `<div class="row"><button type="button" class="btn btn-sm" id="add-linha">${icon('plus')}Adicionar plantão</button></div>`
      + `<div class="row"><span class="hint">Atalhos:</span><button type="button" class="btn btn-sm" id="p12">2 de 12h</button><button type="button" class="btn btn-sm" id="p24">1 de 24h</button></div></fieldset>`
      + `<p class="alert" id="balanco" aria-live="polite"></p>`
      + `<div class="two">${field('Diferença em dinheiro', 'lado', select('lado', [['0', 'Sem dinheiro'], ['1', 'Colega me paga'], ['-1', 'Eu pago']], a?.dif ? Math.sign(a.dif) : 0))}${moneyField('Valor', 'dif', Math.abs(a?.dif || 0))}</div>`
      + field('Observação (opcional)', 'obs', inp('obs', a?.obs || '')),
    mount(form) {
      wirePerson(form);
      const box = $('#linhas', form);
      const linhas = () => $$('[data-row]', box);
      const lerLinha = row => { const g = k => $(`[data-f="${k}"]`, row).value; return {v: g('v') === 'avulso' ? '' : g('v'), turno: g('turno'), ini: g('ini'), fim: g('fim'), data: g('data')}; };
      const sync = () => {
        $('#sem-linhas', form).hidden = linhas().length > 0 || jaFacos.length > 0;
        const marcados = $$('[name="meu"]:checked', form).map(x => x.value);
        const m = horasDe([...jaMeus, ...marcados]);
        const f = horasDe(jaFacos) + linhas().reduce((t, r) => { const o = lerLinha(r); return t + (isTime(o.ini) && isTime(o.fim) ? duracao(o) : 0); }, 0);
        const b = $('#balanco', form), qm = jaMeus.length + marcados.length, qf = jaFacos.length + linhas().length;
        b.hidden = !m && !f;
        b.textContent = `Você passa ${nPlantoes(qm || 0).replace(/^0 plantões$/, 'nenhum plantão')} (${fmtH(m)}) e faz ${qf ? nPlantoes(qf) : 'nenhum plantão'} (${fmtH(f)}).${m && f && m !== f ? ' As horas são diferentes: confira se é isso mesmo.' : ''}`;
      };
      const add = f => { box.insertAdjacentHTML('beforeend', linhaHtml(f)); sync(); return linhas().at(-1); };
      const padraoLinha = turno => padrao(turno, plantao(jaMeus[0] || $$('[name="meu"]:checked', form)[0]?.value));
      if (a && jaMeus.length && !jaFacos.length) add(padraoLinha(plantao(jaMeus[0])?.turno || 'SD'));
      form.addEventListener('click', e => {
        if (e.target.closest('#add-linha')) $('[data-f="data"]', add(padraoLinha(linhas().length ? lerLinha(linhas().at(-1)).turno : 'SD'))).focus();
        if (e.target.closest('#p12')) { box.innerHTML = ''; add(padraoLinha('SD')); add(padraoLinha('SD')); }
        if (e.target.closest('#p24')) { box.innerHTML = ''; add(padraoLinha('P24')); }
        const rm = e.target.closest('[data-rm]'); if (rm) { rm.closest('[data-row]').remove(); sync(); }
      });
      form.addEventListener('change', e => {
        const row = e.target.closest('[data-row]');
        if (row && (e.target.dataset.f === 'v' || e.target.dataset.f === 'turno')) {
          const o = lerLinha(row), v = vincById(o.v || 'avulso');
          if (o.turno !== 'OU' || e.target.dataset.f === 'turno') { const h = turnoHoras(o.turno, v); $('[data-f="ini"]', row).value = h.ini; $('[data-f="fim"]', row).value = h.fim; }
        }
        sync();
      });
      form.addEventListener('input', sync); sync();
    },
    onSubmit(form) {
      if (!form.elements.pessoa.value.trim()) return 'Informe o nome do colega.';
      const novosMeus = $$('[name="meu"]:checked', form).map(x => x.value);
      for (const i of novosMeus) { const p = plantao(i); if (!p) return 'Um dos plantões escolhidos não existe mais.'; if (cedido(p)) return `${shiftText(i)} já foi passado ou trocado.`; }
      const novos = [];
      for (const row of $$('[data-row]', form)) {
        const g = k => $(`[data-f="${k}"]`, row).value, o = {v: g('v') === 'avulso' ? '' : g('v'), turno: g('turno'), ini: g('ini'), fim: g('fim'), data: g('data')};
        if (!isTime(o.ini) || !isTime(o.fim)) return 'Informe entrada e saída de cada plantão que você vai fazer.';
        if (!isDate(o.data)) return 'Informe a data de cada plantão que você vai fazer, ou remova a linha.';
        novos.push(o);
      }
      const sairao = new Set(novosMeus), aceitos = [];
      for (const o of novos) { const bl = bloqueio(o); if (bl) return avisoBloqueio(o.data, bl); const c = choque(o, sairao, aceitos); if (c) return avisoChoque(o.data, c); aceitos.push(o); }
      if (!jaMeus.length && !jaFacos.length && !novosMeus.length && !novos.length) return 'Informe pelo menos um plantão. O outro lado pode ficar a combinar.';
      const lado = +form.elements.lado.value, v = parseMoney(form.elements.dif.value);
      if (lado && !(v > 0)) return 'Informe o valor da diferença.';
      if (a && divida(a).pago > (lado ? v : 0)) return 'Já há pagamentos registrados. Desfaça-os antes de reduzir a diferença.';
      const antes = JSON.stringify(S), person = readPerson(form), id = a?.id || uid();
      let x = S.acertos.find(i => i.id === id);
      if (!x) { x = {id, tipo: 'troca', meus: [], facos: [], pags: [], venc: '', baixa: false, criado: today()}; S.acertos.push(x); }
      x.meus = [...x.meus, ...novosMeus];
      Object.assign(x, {pessoa: person.id, dif: lado * (lado ? v : 0), obs: form.elements.obs.value.trim()});
      if (novos.length) { novos.forEach(({data, ...o}) => x.facos.push(newShift(o, data, {origem: id}).id)); x.baixa = false; }
      reindex(); commit('Troca salva' + (novos.length ? conflictNote(novos.map(o => o.data)) : ''));
      if (!a) oferecerDesfazer(antes, 'Troca registrada.', 'Desfazer troca', 'Troca desfeita');
    }
  });
}

/* ===== Pagamentos ===== */
function formPagar(a) {
  const d = divida(a), rec = d.lado === 'receber', nome = pessoa(a.pessoa).nome;
  openSheet({
    title: rec ? `Recebimento de ${nome}` : `Pagamento para ${nome}`, submit: 'Registrar',
    body: `<p class="muted">Em aberto: <b>${money(d.aberto)}</b>. Para pagamento parcial, diminua o valor.</p>${moneyField(rec ? 'Valor recebido' : 'Valor pago', 'valor', d.aberto)}${field('Data', 'data', inp('data', today(), 'type="date"'))}`,
    onSubmit(form) {
      const valor = parseMoney(form.elements.valor.value), data = form.elements.data.value, x = S.acertos.find(i => i.id === a.id);
      if (!x) return 'Este registro não existe mais.';
      if (!(valor > 0) || valor > divida(x).aberto) return `Informe um valor entre 0,01 e ${money(divida(x).aberto)}.`;
      if (!isDate(data)) return 'Informe a data.';
      x.pags.push({data, valor}); commit(divida(x).aberto ? 'Pagamento parcial registrado' : 'Acerto quitado');
    }
  });
}
const grupo = pid => saldos().find(g => g.p.id === pid);
function compensar(pid) {
  const g = grupo(pid); if (!g) return;
  const valor = Math.min(g.aReceber, g.aPagar);
  confirmSheet('Compensar valores', `Abater ${money(valor)} do que ${g.p.nome} te deve e do que você deve. Sobra apenas a diferença.`, 'Compensar', () => {
    for (const lado of ['receber', 'pagar']) {
      let resto = valor;
      for (const a of (grupo(pid)?.[lado] || [])) {
        const v = Math.min(resto, divida(a).aberto);
        if (v > 0) { a.pags.push({data: today(), valor: cents(v), comp: true}); resto = cents(resto - v); }
      }
    }
    commit('Valores compensados');
  }, false);
}
function quitar(pid) {
  const g = grupo(pid); if (!g) return;
  confirmSheet('Quitar tudo', `Marcar como pagos hoje: ${money(g.aReceber)} que ${g.p.nome} te deve e ${money(g.aPagar)} que você deve.`, 'Quitar', () => {
    const h = grupo(pid); if (h) [...h.receber, ...h.pagar].forEach(a => a.pags.push({data: today(), valor: divida(a).aberto}));
    commit('Acertos quitados');
  }, false);
}
function cobrar(pid) {
  const g = grupo(pid); if (!g) return;
  const nome = g.p.nome.replace(/\(.*?\)/g, '').trim().split(' ')[0];
  const linha = a => `• ${textoAcerto(a)}: ${money(divida(a).aberto)}`;
  const parts = [`Oi, ${nome}! Tudo bem? Passando para alinhar nossos plantões.`];
  if (g.receber.length) parts.push('', 'Em aberto comigo:', ...g.receber.map(linha), `Total: ${money(g.aReceber)}`);
  if (g.pagar.length) parts.push('', 'O que eu te devo:', ...g.pagar.map(linha), `Total: ${money(g.aPagar)}`);
  if (g.receber.length && g.pagar.length) { const n = cents(g.aReceber - g.aPagar); parts.push('', n === 0 ? 'Uma coisa compensa a outra.' : n > 0 ? `Descontando, falta você me passar ${money(n)}.` : `Descontando, eu te passo ${money(-n)}.`); }
  if (g.medeve.length) parts.push('', 'Plantões para devolver para mim:', ...g.medeve.map(a => `• pelo de ${listaTexto(a.facos)}`), 'Qual data fica boa para você?');
  const num = numeroWhats(g.p.tel);
  openSheet({
    title: `Mensagem para ${g.p.nome}`,
    body: `${field('Edite se quiser', 'msg', `<textarea id="f-msg" name="msg" rows="11">${esc(parts.join('\n'))}</textarea>`)}
      <div class="row"><button type="button" class="btn btn-primary" id="copiar">Copiar mensagem</button><a class="btn" id="zap" target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a></div>`,
    mount(form) {
      const t = form.elements.msg, a = $('#zap', form);
      const upd = () => a.href = `https://wa.me/${num}?text=${encodeURIComponent(t.value)}`;
      t.addEventListener('input', upd); upd();
      $('#copiar', form).addEventListener('click', () => copyText(t));
    }
  });
}

/* ===== Compartilhar trocas e repasses com um colega ===== */
const numeroWhats = tel => { const t = String(tel || '').replace(/\D/g, ''); return t.length === 10 || t.length === 11 ? '55' + t : t; };
const primeiroNome = n => n.replace(/\(.*?\)/g, '').trim().split(' ')[0] || 'colega';
const nomeTurno = p => p.turno === 'OU' ? fmtH(duracao(p)) : TURNOS[p.turno].nome;
const plantaoMsg = id => { const p = plantao(id); return p ? `• ${fmtDow(p.data)}: ${nomeTurno(p)} em ${vOf(p).nome}, ${faixa(p)}` : ''; };
/* Um registro vira um bloco de texto escrito do seu ponto de vista ("eu", "você" = o colega). */
function blocoAcerto(a, valores) {
  const d = divida(a), out = [];
  const lista = (titulo, ids, vazio) => { const l = ids.filter(plantao); out.push(l.length ? titulo : `${titulo} ${vazio}`); l.forEach(i => out.push(plantaoMsg(i))); };
  if (a.tipo === 'troca') {
    out.push('TROCA');
    lista('Você faz o meu plantão:', a.meus, 'a combinar');
    lista('Eu faço o seu plantão:', a.facos, 'a combinar');
    const pd = plantaoDevido(a);
    out.push(pd === 'devo' ? `Pendente: eu te devo ${nPlantoes(a.meus.length)}.` : pd === 'medeve' ? `Pendente: você me deve ${nPlantoes(a.facos.length)}.` : a.baixa ? 'Devolução combinada.' : 'Troca fechada.');
  } else if (a.dir === 'passei') {
    out.push('REPASSE'); lista('Passei para você:', [a.plantao], '');
  } else {
    out.push('REPASSE'); lista('Peguei de você:', [a.plantao], '');
  }
  if (valores && a.tipo === 'repasse' && a.pagador === 'direto') out.push(a.dir === 'passei' ? 'O local paga direto a você.' : 'O local me paga direto.');
  if (valores && d.total) {
    const quem = d.lado === 'receber' ? 'você me passa' : 'eu te passo';
    out.push(`${a.tipo === 'troca' ? 'Diferença' : 'Valor'}: ${quem} ${money(d.total)}${d.pago ? ` (já pago ${money(d.pago)}${d.aberto ? `, falta ${money(d.aberto)}` : ', quitado'})` : ''}.`);
  }
  if (a.obs) out.push(`Obs.: ${a.obs}`);
  return out;
}
function textoCompartilhar(pid, {escopo = 'futuros', valores = true, so = null} = {}) {
  const p = pessoa(pid), hoje = today();
  let list = so ? [so] : S.acertos.filter(a => a.pessoa === pid);
  if (!so) list = list.filter(a => escopo === 'todos' || aberto(a) || (escopo === 'futuros' && idsDoAcerto(a).some(i => (plantao(i)?.data || '') >= hoje)));
  list.sort((x, y) => dataAcerto(x).localeCompare(dataAcerto(y)));
  if (!list.length) return '';
  const linhas = [`Oi, ${primeiroNome(p.nome)}! ${so ? 'Confere a nossa combinação de plantão:' : 'Resumo do que combinamos de trocas e repasses de plantão:'}`];
  list.forEach(a => linhas.push('', ...blocoAcerto(a, valores)));
  const g = so ? null : grupo(pid);
  if (valores && g && (g.aReceber || g.aPagar)) {
    const n = cents(g.aReceber - g.aPagar);
    linhas.push('', n > 0 ? `No total, em aberto: você me passa ${money(n)}.` : n < 0 ? `No total, em aberto: eu te passo ${money(-n)}.` : 'Os valores em aberto se compensam.');
  }
  linhas.push('', 'Confere se está igual aí? Se algo estiver diferente, me avisa.');
  return linhas.join('\n');
}
function compartilhar(pid, so = null) {
  const p = pessoa(pid), num = numeroWhats(p.tel), app = !!window.AndroidBridge?.compartilhar;
  openSheet({
    title: `Compartilhar com ${p.nome}`,
    body: (so ? '' : seg('O que incluir', 'escopo', [['futuros', 'Daqui para frente'], ['abertos', 'Só pendências'], ['todos', 'Tudo']], 'futuros'))
      + '<label class="check"><input type="checkbox" name="valores" checked>Incluir valores (R$)</label>'
      + field('Mensagem (edite se quiser)', 'msg', '<textarea id="f-msg" name="msg" rows="12" placeholder="Nada a compartilhar neste filtro."></textarea>')
      + `<div class="row"><button type="button" class="btn btn-primary" id="copiar">Copiar mensagem</button><a class="btn" id="zap" target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a>${app ? '<button type="button" class="btn" id="enviar">Compartilhar…</button>' : ''}</div>`
      + '<p class="hint">Só o texto vai para o colega; ele não recebe acesso ao seu app.</p>',
    mount(form) {
      const f = form.elements, t = f.msg, zap = $('#zap', form);
      const gera = () => { t.value = textoCompartilhar(pid, {escopo: f.escopo?.value || 'futuros', valores: f.valores.checked, so}); upd(); };
      const upd = () => zap.href = `https://wa.me/${num}?text=${encodeURIComponent(t.value)}`;
      $$('input[name="escopo"], input[name="valores"]', form).forEach(i => i.addEventListener('change', gera));
      t.addEventListener('input', upd);
      $('#copiar', form).addEventListener('click', () => t.value ? copyText(t) : toast('Nada a copiar neste filtro.'));
      $('#enviar', form)?.addEventListener('click', () => { try { AndroidBridge.compartilhar(t.value); } catch (e) { toast('Não foi possível abrir o compartilhamento.'); } });
      gera();
    }
  });
}
/* ===== Vínculo e colegas ===== */
const CORES = ['Verde-petróleo','Azul','Âmbar','Rosa','Roxo','Verde','Celeste','Cinza'];
function formVinculo(v) {
  const used = S.vinculos.map(x => x.cor), cor = v ? v.cor : [0,1,2,3,4,5,6,7].find(i => !used.includes(i)) ?? 0;
  openSheet({
    title: v ? 'Editar vínculo' : 'Novo vínculo', submit: 'Salvar vínculo',
    body: field('Nome do local', 'nome', inp('nome', v?.nome || '', 'type="text" placeholder="Ex.: Hospital Municipal"'))
      + `<div class="two">${field('Sigla', 'sigla', inp('sigla', v?.sigla || '', 'type="text" maxlength="8" placeholder="HM"'), 'Aparece no calendário.')}${field('Contrato', 'tipo', select('tipo', ['CLT','Estatutário','PJ','Cooperativa','Autônomo','Temporário','Outro'].map(x => [x, x]), v?.tipo || 'CLT'))}</div>`
      + seg('Cor', 'cor', CORES.map((n, i) => [String(i), `<span class="dot v${i}"></span>`, n]), String(cor), 'swatches')
      + `<fieldset class="box"><legend class="legend">Valor usual do repasse (opcional)</legend><span class="hint">Só serve para preencher o valor quando você registrar um repasse.</span><div class="three">${['SD','SN','M','T','P24'].map(k => moneyField(TURNOS[k].nome, 'val' + k, v?.valores[k])).join('')}</div></fieldset>`
      + field('Plantão diurno começa às', 'inicio', inp('inicio', v?.inicio || '07:00', 'type="time"')),
    onSubmit(form) {
      const f = form.elements, nome = f.nome.value.trim(); if (!nome) return 'Dê um nome ao local.';
      const valores = {OU: v?.valores.OU || 0};
      for (const k of ['SD','SN','M','T','P24']) valores[k] = parseMoney(f['val' + k].value);
      if (Object.values(valores).some(Number.isNaN)) return 'Há um valor inválido. Use o formato 350,00.';
      const o = {nome, sigla: f.sigla.value.trim() || nome.split(/\s+/).map(w => w[0]).join('').slice(0, 4).toUpperCase(), cor: +f.cor.value, tipo: f.tipo.value, valores,
        inicio: isTime(f.inicio.value) ? f.inicio.value : '07:00'};
      if (v) Object.assign(vinc(v.id) || {}, o); else S.vinculos.push({id: uid(), ...o});
      commit('Vínculo salvo');
    }
  });
}
function excluirVinculo(v) {
  const n = S.plantoes.filter(p => p.v === v.id).length;
  openSheet({
    title: `Excluir ${v.nome}?`, submit: 'Excluir vínculo', cls: 'btn-danger solid',
    body: `<p>O local sai da sua lista.</p>${n ? `<label class="check"><input type="checkbox" name="junto" id="f-junto">Excluir também os ${n} plantões e seus repasses</label><p class="hint">Sem marcar, os plantões ficam como "Avulso".</p>` : ''}`,
    onSubmit(form) {
      if (form.elements.junto?.checked) S.plantoes.filter(p => p.v === v.id).forEach(p => removeShift(p.id));
      else S.plantoes.forEach(p => { if (p.v === v.id) p.v = ''; });
      S.vinculos = S.vinculos.filter(x => x.id !== v.id);
      Object.keys(S.recebidos).forEach(k => { if (k.startsWith(v.id + '|')) delete S.recebidos[k]; });
      if (UI.filtro === v.id) UI.filtro = '';
      reindex(); commit('Vínculo excluído');
    }
  });
}
function formPessoa(p) {
  const livre = p && !S.acertos.some(a => a.pessoa === p.id);
  openSheet({
    title: p ? 'Editar colega' : 'Novo colega', submit: 'Salvar',
    body: field('Nome', 'nome', inp('nome', p?.nome || '')) + field('WhatsApp (opcional)', 'tel', inp('tel', p?.tel || '', 'type="tel"'))
      + (p && !livre ? '<p class="hint">Para excluir este colega, exclua antes os repasses e trocas dele.</p>' : ''),
    extra: livre ? '<button type="button" class="btn btn-ghost btn-danger" id="del-pessoa">Excluir</button>' : '',
    mount(form) { $('#del-pessoa', dlg)?.addEventListener('click', () => { S.pessoas = S.pessoas.filter(x => x.id !== p.id); closeSheet(); commit('Colega excluído'); }); },
    onSubmit(form) {
      const nome = form.elements.nome.value.trim(), tel = form.elements.tel.value.trim(); if (!nome) return 'Informe o nome.';
      if (S.pessoas.some(x => x.id !== p?.id && x.nome.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'))) return 'Já existe um colega com esse nome.';
      if (p) Object.assign(S.pessoas.find(x => x.id === p.id) || {}, {nome, tel}); else S.pessoas.push({id: uid(), nome, tel});
      commit('Colega salvo');
    }
  });
}

/* ===== Exclusões ===== */
function removeShift(id) {
  S.plantoes = S.plantoes.filter(p => p.id !== id);
  S.acertos = S.acertos.filter(a => {
    if (a.tipo === 'repasse') return a.plantao !== id;
    a.meus = a.meus.filter(i => i !== id);
    a.facos = a.facos.filter(i => i !== id);
    return a.meus.length || a.facos.length;
  });
}
function excluirPlantao(p) {
  const linked = S.acertos.some(a => idsDoAcerto(a).includes(p.id));
  confirmSheet('Excluir plantão?', `${shiftText(p.id)}.${linked ? ' O repasse ou troca ligado a ele também será ajustado ou excluído, com os pagamentos registrados.' : ''}`, 'Excluir', () => { removeShift(p.id); reindex(); commit('Plantão excluído'); });
}
/* Desfazer troca ou repasse: tira o registro, devolve à agenda o que foi passado e tira o que seria feito no lugar. */
function desfazerAcerto(a) {
  const rep = a.tipo === 'repasse', nome = pessoa(a.pessoa).nome, nomeTipo = rep ? 'repasse' : 'troca';
  const voltam = (rep ? (a.dir === 'passei' ? [a.plantao] : []) : a.meus).filter(i => plantao(i));
  const saem = S.plantoes.filter(p => p.origem === a.id).map(p => p.id);
  const ligados = S.acertos.filter(x => x.id !== a.id && idsDoAcerto(x).some(i => saem.includes(i))).length;
  const pago = divida(a).pago;
  const lista = ids => `<ul class="lista-plantoes">${ids.map(i => `<li>${esc(shiftText(i))}</li>`).join('')}</ul>`;
  openSheet({
    title: `Desfazer ${nomeTipo}?`, submit: `Desfazer ${nomeTipo}`, cls: 'btn-danger solid',
    body: `<p>${rep ? (a.dir === 'passei' ? 'Repasse para' : 'Repasse de') : 'Troca com'} <b>${esc(nome)}</b> volta ao que era antes de ser registrado.</p>`
      + (voltam.length ? `<p><b>Voltam para a sua agenda:</b></p>${lista(voltam)}` : '')
      + (saem.length ? `<p><b>Saem da agenda:</b></p>${lista(saem)}` : '')
      + (!voltam.length && !saem.length ? '<p class="muted">Só o registro será removido; nenhum plantão muda de lugar.</p>' : '')
      + (pago ? `<p class="alert bad">${money(pago)} em pagamentos anotados neste registro também serão apagados.</p>` : '')
      + (ligados ? `<p class="alert bad">${ligados} outro(s) registro(s) ligado(s) a esses plantões serão ajustados ou excluídos.</p>` : '')
      + '<p class="hint">Logo depois aparece o botão para refazer no topo da tela, por 4 segundos.</p>',
    onSubmit() {
      const antes = JSON.stringify(S), datas = voltam.map(i => plantao(i).data);
      S.acertos = S.acertos.filter(x => x.id !== a.id);
      saem.forEach(removeShift);
      reindex(); commit();
      oferecerDesfazer(antes, `${rep ? 'Repasse' : 'Troca'} com ${nome} desfeit${rep ? 'o' : 'a'}${voltam.length ? ': seus plantões voltaram para a agenda' : ''}${conflictNote(datas)}.`, `Refazer ${nomeTipo}`, `${rep ? 'Repasse refeito' : 'Troca refeita'}`);
      scrollTo(0, 0);
    }
  });
}
/* Faixa no topo com um botão que volta ao estado de antes. */
function oferecerDesfazer(antes, texto, btn, ok) { UI.desfazer = {antes, texto, btn, ok}; render(); }

function apagarMes() {
  const mes = UI.mes, filtro = UI.filtro;
  const list = S.plantoes.filter(p => monthOf(p.data) === mes && (!filtro || (filtro === 'avulso' ? !vinc(p.v) : p.v === filtro)));
  if (!list.length) return toast('Não há plantões para apagar neste mês.');
  const ids = new Set(list.map(p => p.id));
  const ligados = S.acertos.filter(a => idsDoAcerto(a).some(i => ids.has(i)));
  const local = filtro ? ` do vínculo ${sigla(vincById(filtro))}` : '';
  openSheet({
    title: `Apagar ${monthName(mes)}`, submit: `Apagar ${list.length} plantão(ões)`, cls: 'btn-danger solid',
    body: `<p>Serão apagados <b>${list.length} plantão(ões)</b>${esc(local)} de ${monthName(mes)}.${filtro ? ' Para apagar o mês inteiro, escolha o filtro "Todos".' : ''}</p>`
      + (ligados.length ? `<p class="alert bad">${ligados.length} repasse(s) ou troca(s) ligados a eles serão excluídos ou voltam a ficar pendentes, junto com os pagamentos anotados nos excluídos.</p>` : '')
      + '<p class="hint">Logo depois aparece o botão Desfazer no topo da tela, por 4 segundos.</p>',
    onSubmit() {
      const antes = JSON.stringify(S);
      ids.forEach(removeShift); reindex();
      commit();
      UI.desfazer = {antes, texto: `${ids.size} plantão(ões) de ${monthName(mes)} apagados.`};
      render(); scrollTo(0, 0);
    }
  });
}
function desfazerExclusao() {
  if (!UI.desfazer) return;
  const ok = UI.desfazer.ok || 'Plantões restaurados';
  S = normalize(JSON.parse(UI.desfazer.antes)); reindex(); commit(ok);
}

/* ===== Texto da escala e backup ===== */
function copiarEscala() {
  const l = S.plantoes.filter(p => monthOf(p.data) === UI.mes && !cedido(p) && (!UI.filtro || (UI.filtro === 'avulso' ? !vinc(p.v) : p.v === UI.filtro))).sort(byTime);
  const text = [`Minha escala de ${monthName(UI.mes)}`, ...l.map(p => `${fmtDow(p.data)}: ${codOf(p)} ${sigla(vOf(p))}, ${p.ini} às ${p.fim}`)].join('\n');
  openSheet({
    title: 'Escala em texto',
    body: l.length ? `${field('Para enviar a quem quiser', 'txt', `<textarea id="f-txt" name="txt" rows="12" readonly>${esc(text)}</textarea>`)}<button type="button" class="btn btn-primary" id="copiar">Copiar escala</button>` : '<p>Não há plantões neste mês.</p>',
    mount(form) { $('#copiar', form)?.addEventListener('click', () => copyText(form.elements.txt)); }
  });
}
const BK_KEY = 'plantao-em-dia:ultimo-backup';
const dadosBackup = () => JSON.stringify({app: 'plantao-em-dia', versao: 1, ...S}, null, 1);
function marcarBackup() { try { localStorage.setItem(BK_KEY, today()); } catch (e) { /* sem armazenamento */ } }
function backup() {
  let ultimo = '';
  try { ultimo = localStorage.getItem(BK_KEY) || ''; } catch (e) { /* sem armazenamento */ }
  openSheet({
    title: 'Backup',
    body: (`<p>Guarda vínculos, plantões, repasses, trocas e colegas em um arquivo.</p><p class="hint">${isDate(ultimo) ? `Último backup feito neste aparelho: ${fmtDM(ultimo)}/${ultimo.slice(0, 4)}.` : 'Nenhum backup feito neste aparelho ainda.'}</p>
           <button type="button" class="btn btn-primary" data-act="exportar">${icon('down')}Baixar arquivo de backup</button>
           <button type="button" class="btn" data-act="backup-texto">Copiar backup como texto</button>`)
      + '<button type="button" class="btn" data-act="importar">Restaurar um backup</button>'
  });
}
function backupTexto(aviso = 'Guarde este texto em um lugar seguro.') {
  openSheet({
    title: 'Backup em texto',
    body: `<p>${esc(aviso)}</p>${field('Backup', 'txt', `<textarea id="f-txt" name="txt" rows="10" readonly>${esc(dadosBackup())}</textarea>`)}<button type="button" class="btn btn-primary" id="copiar">Copiar</button>`,
    mount(form) { $('#copiar', form).addEventListener('click', () => { marcarBackup(); copyText(form.elements.txt); }); }
  });
}
async function exportar() {
  const data = dadosBackup(), filename = `plantoes-backup-${today()}.json`;
  if (window.AndroidBridge?.saveBackup) {   /* app Android: grava em Downloads */
    let ok = false;
    try { ok = !!AndroidBridge.saveBackup(filename, data); } catch (e) { /* cai no texto */ }
    if (ok) { marcarBackup(); toast('Backup salvo na pasta Downloads'); return; }
    return backupTexto('Não foi possível salvar o arquivo. Copie o texto e guarde.');
  }
  if (window.claude?.use) {
    const dl = await claude.use('downloads');
    if (dl) {
      try { await dl.save({filename, data}); marcarBackup(); toast('Backup salvo'); return; }
      catch (e) { if (e.code === 'declined') return; }
    }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], {type: 'application/json'})); a.download = filename;
    document.body.append(a); a.click(); a.remove(); marcarBackup(); toast('Backup baixado'); return;
  }
  backupTexto('Não foi possível baixar o arquivo aqui. Copie o texto e guarde.');
}
function importar() {
  openSheet({
    title: 'Restaurar backup', submit: 'Substituir meus dados', cls: 'btn-danger solid',
    body: field('Arquivo do backup (.json)', 'arq', '<input id="f-arq" name="arq" type="file" accept=".json,application/json">')
      + field('Ou cole o texto aqui', 'txt', '<textarea id="f-txt" name="txt" rows="5"></textarea>')
      + '<p class="hint">Tudo o que está no app será trocado pelo conteúdo do backup.</p>',
    mount(form) { form.elements.arq.addEventListener('change', () => { const f = form.elements.arq.files[0]; if (f) f.text().then(t => form.elements.txt.value = t); }); },
    onSubmit(form) {
      let raw;
      try { raw = JSON.parse(form.elements.txt.value); } catch (e) { return 'Não consegui ler esse backup. Escolha o arquivo .json gerado pelo app.'; }
      if (raw?.app !== 'plantao-em-dia') return 'Esse arquivo não é um backup da Escala.';
      S = normalize(raw); reindex(); commit('Backup restaurado');
    }
  });
}

/* ===== Dias bloqueados ===== */
function formBloqueio(b, dia) {
  const d0 = b?.ini || dia || UI.dia;
  openSheet({
    title: b ? 'Editar bloqueio' : 'Bloquear dias', submit: b ? 'Salvar' : 'Bloquear',
    body: field('Motivo', 'titulo', inp('titulo', b?.titulo || '', 'type="text" maxlength="60" placeholder="Casamento, viagem, prova, folga combinada"'))
      + `<div class="two">${field('De', 'ini', inp('ini', d0, 'type="date"'))}${field('Até', 'fim', inp('fim', b?.fim || d0, 'type="date"'))}</div>`
      + '<p class="hint">Nesses dias o app não deixa lançar plantão novo. Os plantões que já estão na agenda continuam lá.</p>',
    mount(form) { form.elements.ini.addEventListener('change', () => { if (form.elements.fim.value < form.elements.ini.value) form.elements.fim.value = form.elements.ini.value; }); },
    onSubmit(form) {
      const titulo = form.elements.titulo.value.trim(), ini = form.elements.ini.value, fim = form.elements.fim.value;
      if (!titulo) return 'Diga o motivo do bloqueio.';
      if (!isDate(ini) || !isDate(fim)) return 'Informe as duas datas.';
      if (fim < ini) return 'A data final não pode ser antes da inicial.';
      if (diffDays(ini, fim) > 366) return 'O bloqueio pode ter no máximo 1 ano.';
      if (b) Object.assign(byId(S.bloqueios, b.id) || {}, {ini, fim, titulo}); else S.bloqueios.push({id: uid(), ini, fim, titulo});
      const ja = S.plantoes.filter(p => !cedido(p) && p.data >= ini && p.data <= fim).length;
      UI.dia = ini; UI.mes = monthOf(ini); reindex();
      commit((b ? 'Bloqueio salvo' : 'Dias bloqueados') + (ja ? `. Atenção: já há ${nPlantoes(ja)} nesse período.` : ''));
    }
  });
}

/* ===== Lembretes ===== */
function formLembrete(r) {
  const un = r && r.min % 1440 === 0 ? 'd' : r && r.min % 60 === 0 ? 'h' : 'm', qtd = !r ? 1 : un === 'd' ? r.min / 1440 : un === 'h' ? r.min / 60 : r.min;
  openSheet({
    title: r ? 'Editar lembrete' : 'Novo lembrete', submit: 'Salvar lembrete',
    body: seg('Quando avisar', 'tipo', [['antes', 'Antes do plantão'], ['vespera', 'Na véspera']], r?.tipo || 'antes')
      + `<div class="two" id="g-antes">${field('Quanto tempo antes', 'qtd', inp('qtd', qtd || 1, 'type="number" min="1" max="999" inputmode="numeric"'))}${field('Unidade', 'un', `<select id="f-un" name="un"><option value="m" ${un === 'm' ? 'selected' : ''}>minutos</option><option value="h" ${un === 'h' ? 'selected' : ''}>horas</option><option value="d" ${un === 'd' ? 'selected' : ''}>dias</option></select>`)}</div>`
      + `<div id="g-vespera">${field('Horário do aviso (no dia anterior)', 'hora', inp('hora', r?.hora || '20:00', 'type="time"'))}</div>`
      + field('Para quais locais', 'v', `<select id="f-v" name="v"><option value="">Todos os locais</option>${S.vinculos.map(x => `<option value="${x.id}" ${r?.v === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>`)
      + field('Título do aviso (opcional)', 'titulo', inp('titulo', r?.titulo || '', 'type="text" maxlength="80" placeholder="Plantão em {quando}"'))
      + field('Mensagem (opcional)', 'msg', inp('msg', r?.msg || '', 'type="text" maxlength="200" placeholder="{turno} em {local}, das {hora} às {fim}."'))
      + '<p class="hint">Nos textos você pode usar: {turno} {cod} {local} {sigla} {hora} {fim} {data} {faixa} {dur} {quando}. Deixe em branco para usar o texto padrão.</p>',
    mount(form) {
      const troca = () => { const v = form.elements.tipo.value === 'vespera'; $('#g-antes', form).hidden = v; $('#g-vespera', form).hidden = !v; };
      form.addEventListener('change', e => { if (e.target.name === 'tipo') troca(); });
      troca();
    },
    onSubmit(form) {
      const tipo = form.elements.tipo.value, hora = form.elements.hora.value;
      let min = 60;
      if (tipo === 'antes') {
        const q = Math.round(Number(form.elements.qtd.value));
        if (!(q >= 1)) return 'Informe quanto tempo antes.';
        min = q * ({m: 1, h: 60, d: 1440}[form.elements.un.value] || 1);
        if (min > 20160) return 'O aviso pode ser até 14 dias antes.';
      } else if (!isTime(hora)) return 'Informe o horário do aviso.';
      if (!r && S.lembretes.regras.length >= 12) return 'Limite de 12 lembretes.';
      const dados = {tipo, min, hora: isTime(hora) ? hora : '20:00', v: form.elements.v.value, titulo: form.elements.titulo.value.trim(), msg: form.elements.msg.value.trim()};
      if (r) Object.assign(byId(S.lembretes.regras, r.id) || {}, dados); else S.lembretes.regras.push({id: uid(), ...dados});
      commit('Lembrete salvo' + (S.lembretes.on ? '' : '. Ligue os lembretes para ativar.'));
    }
  });
}
function ligarLembretes() {
  const L = S.lembretes;
  if (!L.on) {
    if (!L.regras.length) L.regras.push({id: uid(), tipo: 'antes', min: 60, hora: '20:00', v: '', titulo: '', msg: ''});
    L.on = true;
    try { window.AndroidBridge?.pedirNotificacoes?.(); } catch (e) { /* segue */ }
    commit(window.AndroidBridge ? 'Lembretes ligados' : 'Lembretes ligados. Eles tocam no aplicativo Android.');
  } else { L.on = false; commit('Lembretes desligados'); }
}

/* ===== Menu e ações ===== */
function menuNovo() {
  const op = [['novo-plantao','cal','Plantão','Um ou vários dias'], ['escala','repeat','Gerar escala','Marcar os dias no calendário'], ['novo-passei','out','Passei um plantão','Repasse para um colega'], ['novo-peguei','in','Peguei um plantão','Vou fazer o de um colega'], ['nova-troca','swap','Troca','Um pelo outro'], ['novo-bloqueio','lock','Bloquear dias','Evento, viagem ou folga combinada'], ['novo-vinculo','case','Vínculo','Novo local de trabalho']];
  openSheet({title: 'Adicionar', body: `<div class="menu">${op.map(([a, i, t, d]) => `<button type="button" data-act="${a}"><span class="avatar">${icon(i)}</span><span><b>${t}</b><span class="small muted">${d}</span></span></button>`).join('')}</div>`});
}
const byId = (list, id) => list.find(x => x.id === id);
const ACTIONS = {
  novo: menuNovo,
  'novo-plantao': d => formPlantao(null, d.dia || (route() === 'agenda' ? UI.dia : today())),
  'editar-plantao': d => plantao(d.id) && formPlantao(plantao(d.id)),
  'excluir-plantao': d => plantao(d.id) && excluirPlantao(plantao(d.id)),
  escala: d => formEscala(d.id),
  passar: d => formRepasse({dir: 'passei', plantaoId: d.id}),
  trocar: d => formTroca({plantaoId: d.id}),
  'novo-passei': () => formRepasse({dir: 'passei'}),
  'novo-peguei': () => formRepasse({dir: 'peguei'}),
  'nova-troca': () => formTroca(),
  'editar-acerto': d => { const a = byId(S.acertos, d.id); if (a) a.tipo === 'repasse' ? formRepasse({a}) : formTroca({a}); },
  'desfazer-acerto': d => { const a = byId(S.acertos, d.id); if (a) desfazerAcerto(a); },
  devolucao: d => { const a = byId(S.acertos, d.id); if (a) formTroca({a}); },
  baixa: d => confirmSheet('Dar baixa no plantão', 'A devolução deixa de aparecer como pendente, sem lançar data na agenda.', 'Dar baixa', () => { const a = byId(S.acertos, d.id); if (a) a.baixa = true; commit('Baixa registrada'); }, false),
  pagar: d => { const a = byId(S.acertos, d.id); if (a && divida(a).aberto) formPagar(a); },
  'desfazer-pag': d => confirmSheet('Desfazer pagamento', 'O último pagamento anotado volta a ficar em aberto.', 'Desfazer', () => { byId(S.acertos, d.id)?.pags.pop(); commit('Pagamento desfeito'); }),
  compensar: d => compensar(d.id), quitar: d => quitar(d.id), cobrar: d => cobrar(d.id),
  compartilhar: d => compartilhar(d.id),
  'compartilhar-acerto': d => { const a = byId(S.acertos, d.id); if (a) compartilhar(a.pessoa, a); },
  'novo-bloqueio': d => formBloqueio(null, d.dia),
  'editar-bloqueio': d => byId(S.bloqueios, d.id) && formBloqueio(byId(S.bloqueios, d.id)),
  'excluir-bloqueio': d => { const b = byId(S.bloqueios, d.id); if (b) confirmSheet('Remover bloqueio', `${b.titulo} (${periodoBloqueio(b)}) deixa de bloquear os dias.`, 'Remover', () => { S.bloqueios = S.bloqueios.filter(x => x.id !== b.id); commit('Bloqueio removido'); }, false); },
  'lembretes-ativar': ligarLembretes,
  'novo-lembrete': () => formLembrete(),
  'editar-lembrete': d => byId(S.lembretes.regras, d.id) && formLembrete(byId(S.lembretes.regras, d.id)),
  'excluir-lembrete': d => { const r = byId(S.lembretes.regras, d.id); if (r) confirmSheet('Excluir lembrete', `O aviso "${quandoRegra(r)}" será apagado.`, 'Excluir', () => { S.lembretes.regras = S.lembretes.regras.filter(x => x.id !== r.id); commit('Lembrete excluído'); }); },
  'pedir-notif': () => { try { AndroidBridge.abrirConfigNotificacoes?.() || AndroidBridge.pedirNotificacoes?.(); } catch (e) { /* segue */ } },
  'testar-notif': () => { try { AndroidBridge.testarNotificacao('Escala', 'Os lembretes estão funcionando.'); toast('Aviso de teste enviado'); } catch (e) { toast('Não foi possível enviar o teste.'); } },
  'novo-vinculo': () => formVinculo(),
  'editar-vinculo': d => vinc(d.id) && formVinculo(vinc(d.id)),
  'excluir-vinculo': d => vinc(d.id) && excluirVinculo(vinc(d.id)),
  'nova-pessoa': () => formPessoa(),
  'editar-pessoa': d => byId(S.pessoas, d.id) && formPessoa(byId(S.pessoas, d.id)),
  'copiar-escala': copiarEscala, exportar, importar, backup, 'backup-texto': () => backupTexto(),
  'apagar-mes': apagarMes, 'desfazer-exclusao': desfazerExclusao,
  'apagar-tudo': () => confirmSheet('Apagar tudo?', 'Vínculos, plantões, repasses e recebimentos serão apagados. Baixe um backup antes se quiser guardar.', 'Apagar tudo', () => { S = emptyState(); reindex(); commit('Dados apagados'); }),
  dia: d => { UI.dia = d.dia; UI.mes = monthOf(d.dia); render(); $(`.cal [data-dia="${d.dia}"]`)?.focus({preventScroll: true}); if (innerWidth < 1080) $('#painel-dia')?.scrollIntoView({block: 'nearest', behavior: 'smooth'}); },
  'ver-dia': d => { UI.dia = d.dia; UI.mes = monthOf(d.dia); location.hash = 'agenda'; },
  mes: d => { UI.mes = addMonths(UI.mes, +d.n); UI.dia = UI.mes === monthOf(today()) ? today() : UI.mes + '-01'; render(); $(`[data-act="mes"][data-n="${d.n}"]`)?.focus({preventScroll: true}); },
  hoje: () => { UI.dia = today(); UI.mes = monthOf(UI.dia); render(); },
  filtro: d => { UI.filtro = d.id; render(); },
  aba: d => { UI.aba = d.id; render(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (Store.mode === 'loading') return toast('Aguarde, seus dados estão carregando.');
  const act = b.dataset.act, d = {...b.dataset};
  const run = () => { if (act !== 'novo' && dlg.open) closeSheet(); ACTIONS[act]?.(d); };
  run();
});
addEventListener('hashchange', () => { closeSheet(); render(); scrollTo(0, 0); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !dlg.open && Store.mode !== 'loading') render(); });
initStore();
