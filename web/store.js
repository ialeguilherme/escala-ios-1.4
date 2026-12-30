/* ===== Armazenamento =====
   Na conta (db privado de cada pessoa) quando disponível; senão neste aparelho.
   Os dados são divididos em documentos por mês/ano para ficarem pequenos. */
const LS_KEY = 'plantao-em-dia:v1';
const Store = {mode:'loading', col:null, saved:{}, queue:new Map(), busy:new Set(), failed:false, slow:false, problem:''};

const stable = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v);

function toShards(st) {
  const sh = {cfg: {vinculos: st.vinculos, pessoas: st.pessoas, bloqueios: st.bloqueios, lembretes: st.lembretes}};
  const push = (k, item) => (sh[k] || (sh[k] = {items: []})).items.push(item);
  const sorted = a => [...a].sort((x, y) => x.id.localeCompare(y.id));
  sorted(st.plantoes).forEach(p => push('p-' + monthOf(p.data), p));
  sorted(st.acertos).forEach(a => push('a-' + a.criado.slice(0, 4), a));
  if (Object.keys(st.recebidos).length) sh.rec = {map: st.recebidos};
  return sh;
}
function fromShards(sh) {
  const raw = {vinculos: sh.cfg?.vinculos, pessoas: sh.cfg?.pessoas, bloqueios: sh.cfg?.bloqueios, lembretes: sh.cfg?.lembretes, plantoes: [], acertos: [], recebidos: sh.rec?.map};
  for (const [k, d] of Object.entries(sh)) {
    if (k.startsWith('p-') && Array.isArray(d.items)) raw.plantoes.push(...d.items);
    if (k.startsWith('a-') && Array.isArray(d.items)) raw.acertos.push(...d.items);
  }
  return normalize(raw);
}

function save() {
  if (Store.mode === 'loading') return;
  const sh = toShards(S);
  if (Store.mode === 'db') {
    for (const k of new Set([...Object.keys(sh), ...Object.keys(Store.saved)])) {
      const text = sh[k] ? stable(sh[k]) : null;
      if (text === (Store.saved[k] ?? null)) continue;
      if (text === null) delete Store.saved[k]; else Store.saved[k] = text;
      Store.queue.set(k, text);
      flush(k);
    }
  } else if (Store.mode === 'local') {
    try { localStorage.setItem(LS_KEY, JSON.stringify(sh)); Store.problem = ''; }
    catch (e) { Store.problem = 'Este navegador não deixou salvar. Baixe um backup em Vínculos.'; }
  }
  paintStatus();
}
/* Uma escrita por vez em cada documento; sempre a versão mais nova. */
async function flush(k) {
  if (Store.busy.has(k)) return;
  Store.busy.add(k);
  while (Store.queue.has(k)) {
    const text = Store.queue.get(k); Store.queue.delete(k);
    const write = () => text === null ? Store.col.doc(k).delete() : Store.col.doc(k).set(JSON.parse(text));
    try {
      try { await write(); }
      catch (e) { if (e.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 800 + Math.random() * 800)); await write(); }
      Store.problem = '';
    } catch (e) {
      delete Store.saved[k];
      Store.problem = e.code === 'quota_exceeded' ? 'O armazenamento está cheio. Exclua plantões antigos.'
        : e.code === 'invalid_argument' ? 'Não foi possível salvar. Seu acesso pode ser somente de leitura.'
        : 'A última alteração não foi salva. Verifique a conexão e altere novamente.';
      render();
    }
  }
  Store.busy.delete(k);
  paintStatus();
}
function statusText() {
  if (Store.mode === 'loading') return 'Carregando…';
  if (Store.problem) return 'Erro ao salvar';
  if (Store.mode === 'local') return 'Salvo neste aparelho';
  return Store.busy.size ? 'Salvando…' : 'Salvo na sua conta';
}
function paintStatus() { $$('[data-sync]').forEach(e => e.textContent = statusText()); }

function initLocal() {
  Store.mode = 'local';
  let sh = null;
  try { sh = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { /* sem armazenamento */ }
  S = sh && sh.cfg ? fromShards(sh) : emptyState();
  render();
}
async function initStore() {
  render();
  let db = null, id = null;
  try {
    if (window.claude?.use) {
      const [d, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      db = d; id = user ? await user.id() : null;
    }
  } catch (e) { db = null; }
  if (!db || !id) return initLocal();
  Store.col = db.collection('data/users/' + id);
  const timer = setTimeout(() => { Store.slow = true; render(); }, 10000);
  Store.col.onSnapshot(snap => {
    const first = Store.mode === 'loading';
    if (snap.empty && snap.metadata.fromCache) return;
    if (!snap.metadata.fromCache) { clearTimeout(timer); Store.slow = false; }
    if (snap.empty) {
      if (first) { Store.mode = 'db'; S = emptyState(); render(); return; }
      if (Store.queue.size || Store.busy.size) return;
    }
    const current = first ? {} : toShards(S);
    let changed = first;
    const seen = new Set();
    for (const doc of snap.docs) {
      seen.add(doc.id);
      if (Store.busy.has(doc.id) || Store.queue.has(doc.id)) continue;
      const text = stable(doc.data());
      if (Store.saved[doc.id] !== text) { current[doc.id] = JSON.parse(text); Store.saved[doc.id] = text; changed = true; }
    }
    if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites)
      for (const k of Object.keys(Store.saved))
        if (!seen.has(k) && !Store.busy.has(k) && !Store.queue.has(k)) { delete Store.saved[k]; delete current[k]; changed = true; }
    Store.mode = 'db';
    if (changed) { if (!first) UI.desfazer = null; S = fromShards(current); render(); }
    else paintStatus();
  }, () => {
    clearTimeout(timer);
    if (Store.mode === 'loading') initLocal();
    Store.problem = 'A conexão com sua conta foi encerrada. Recarregue a página para continuar sincronizando.';
    render();
  });
}
