let allFichas    = [];
let currentFicha = null;

// ─── Auth check ───────────────────────────────────────────────────
async function checkAuth() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { window.location.href = 'login.html'; return false; }
  if (session.user.user_metadata?.role !== 'admin') { window.location.href = 'login.html'; return false; }
  return true;
}

// ─── Carregar fichas ──────────────────────────────────────────────
async function loadFichas() {
  const { data, error } = await db
    .from('fichas')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) { console.error(error); return; }
  allFichas = data || [];
  renderTable(allFichas);
  updateStats(allFichas);
}

function updateStats(fichas) {
  document.getElementById('totalFichas').textContent = fichas.length;
  document.getElementById('totalCompetidores').textContent = new Set(fichas.map(f => f.competidor)).size;
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function buildRows(fichas, tbodyId) {
  const tbody = document.getElementById(tbodyId);
  if (!fichas.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="empty">Nenhuma ficha encontrada.</td></tr>`;
    return;
  }
  tbody.innerHTML = fichas.map((f, i) => {
    const tecnicas = Array.isArray(f.tecnica) ? f.tecnica : [f.tecnica];
    const tags = tecnicas.map(t => `<span class="tag">${t}</span>`).join('');
    return `
      <tr>
        <td style="color:var(--muted)">${i + 1}</td>
        <td style="color:var(--gold);font-weight:700;letter-spacing:2px;font-size:12px">${f.codigo || '—'}</td>
        <td><strong>${f.competidor}</strong></td>
        <td style="color:var(--gold)">${f.drink}</td>
        <td>${f.copo}</td>
        <td>${tags}</td>
        <td>${f.coagem}</td>
        <td style="color:var(--muted);font-size:12px">${formatDate(f.created_at)}</td>
        <td>
          <button class="btn-action" onclick="openModal('${f.id}')">Ver</button>
          <button class="btn-action" onclick="downloadPDF('${f.id}')">PDF</button>
          <button class="btn-action danger" onclick="deleteFicha('${f.id}')">Excluir</button>
        </td>
      </tr>`;
  }).join('');
}

function renderTable(fichas) {
  const pendentes = fichas.filter(f => !f.pdf_gerado);
  buildRows(pendentes, 'fichasBody');
}

// ─── Busca ────────────────────────────────────────────────────────
document.getElementById('searchInput').addEventListener('input', function () {
  const q = this.value.toLowerCase();
  const filtered = allFichas.filter(f =>
    f.competidor.toLowerCase().includes(q) || f.drink.toLowerCase().includes(q)
  );
  renderTable(filtered);
  updateStats(filtered);
});

// ─── Modal detalhe ────────────────────────────────────────────────
function openModal(id) {
  currentFicha = allFichas.find(f => f.id === id);
  if (!currentFicha) return;
  document.getElementById('hist-overlay').classList.remove('show');
  const f = currentFicha;

  document.getElementById('modalDrink').textContent = f.drink;
  document.getElementById('modalCompetidor').textContent = f.competidor;

  const ings = Array.isArray(f.ingredientes)
    ? f.ingredientes.map((i, n) => `${n + 1}. ${i.ml} ml — ${i.nome}`).join('\n')
    : f.ingredientes;
  const ingEl = document.getElementById('modalIngredientes');
  ingEl.style.whiteSpace = 'pre-line';
  ingEl.textContent = ings;

  document.getElementById('modalCopo').textContent = f.copo;
  document.getElementById('modalTecnica').textContent =
    Array.isArray(f.tecnica) ? f.tecnica.join(', ') : f.tecnica;
  document.getElementById('modalCoagem').textContent = f.coagem;

  const prepEl = document.getElementById('modalPreparo');
  prepEl.style.whiteSpace = 'pre-line';
  prepEl.textContent = f.preparo;

  document.getElementById('modal-overlay').classList.add('show');
}

document.getElementById('modalBtnFechar').addEventListener('click', () => {
  document.getElementById('modal-overlay').classList.remove('show');
});
document.getElementById('modal-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove('show');
});

// ─── Excluir ficha ────────────────────────────────────────────────
async function deleteFicha(id) {
  const ficha = allFichas.find(f => f.id === id);
  if (!ficha) return;
  const confirmMsg = `Excluir a ficha de "${ficha.competidor}" (${ficha.drink})?\n\nEssa ação não pode ser desfeita.`;
  if (!confirm(confirmMsg)) return;

  const { error } = await db.from('fichas').delete().eq('id', id);
  if (error) { alert('Erro ao excluir ficha: ' + error.message); return; }

  allFichas = allFichas.filter(f => f.id !== id);
  document.getElementById('modal-overlay').classList.remove('show');
  const q = document.getElementById('searchInput').value.toLowerCase();
  const filtered = q
    ? allFichas.filter(f => f.competidor.toLowerCase().includes(q) || f.drink.toLowerCase().includes(q))
    : allFichas;
  renderTable(filtered);
  updateStats(allFichas);
}

// ─── Marcar como gerado no Supabase ───────────────────────────────
async function marcarPdfGerado(id) {
  await db.from('fichas').update({ pdf_gerado: true }).eq('id', id);
  const ficha = allFichas.find(f => f.id === id);
  if (ficha) ficha.pdf_gerado = true;
}

// ─── PDF individual ───────────────────────────────────────────────
async function downloadPDF(id) {
  const f = allFichas.find(x => x.id === id);
  if (!f) return;
  buildPDF(f).save(`ficha-${(f.codigo || f.drink).replace(/\s+/g, '_')}.pdf`);
  await marcarPdfGerado(id);
  const q = document.getElementById('searchInput').value.toLowerCase();
  const filtered = q
    ? allFichas.filter(x => x.competidor.toLowerCase().includes(q) || x.drink.toLowerCase().includes(q))
    : allFichas;
  renderTable(filtered);
  document.getElementById('modal-overlay').classList.remove('show');
}

document.getElementById('modalBtnPDF').addEventListener('click', () => {
  if (currentFicha) downloadPDF(currentFicha.id);
});

document.getElementById('modalBtnExcluir').addEventListener('click', () => {
  if (currentFicha) deleteFicha(currentFicha.id);
});

// ─── PDF em lote ──────────────────────────────────────────────────
document.getElementById('btnPDFLote').addEventListener('click', async () => {
  if (!allFichas.length) return;
  const btn = document.getElementById('btnPDFLote');
  btn.textContent = 'Gerando...';
  btn.disabled = true;

  try {
    const pendentes = allFichas.filter(f => !f.pdf_gerado);
    if (!pendentes.length) return;

    const zip = new JSZip();
    pendentes.forEach(f => {
      const pdfBytes = buildPDF(f).output('arraybuffer');
      zip.file(`${f.codigo || 'ficha'}-${f.drink.replace(/\s+/g, '_')}.pdf`, pdfBytes);
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'fichas-bartenders-meet.zip';
    a.click();

    await Promise.all(pendentes.map(f => marcarPdfGerado(f.id)));
    renderTable(allFichas);
  } finally {
    btn.textContent = 'PDF em Lote';
    btn.disabled = false;
  }
});

// ─── Export CSV ───────────────────────────────────────────────────
document.getElementById('btnCSV').addEventListener('click', () => {
  if (!allFichas.length) return;
  const headers = ['Código', 'Competidor', 'Drink', 'Ingredientes', 'Copo', 'Técnica', 'Coagem', 'Preparo', 'Data'];
  const rows = allFichas.map(f => {
    const ings = Array.isArray(f.ingredientes)
      ? f.ingredientes.map(i => `${i.ml}ml ${i.nome}`).join(' | ') : '';
    const tecs = Array.isArray(f.tecnica) ? f.tecnica.join(' | ') : f.tecnica;
    return [
      `"${f.codigo || ''}"`, `"${f.competidor}"`, `"${f.drink}"`, `"${ings}"`,
      `"${f.copo}"`, `"${tecs}"`, `"${f.coagem}"`,
      `"${f.preparo.replace(/"/g, '""')}"`, `"${formatDate(f.created_at)}"`
    ].join(',');
  });
  const blob = new Blob(['\uFEFF' + [headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'fichas-bartenders-meet.csv';
  a.click();
});

// ─── Histórico ────────────────────────────────────────────────────
document.getElementById('btnHistorico').addEventListener('click', () => {
  const historico = allFichas.filter(f => f.pdf_gerado);
  buildRows(historico, 'histBody');
  document.getElementById('hist-overlay').classList.add('show');
});
document.getElementById('btnCloseHist').addEventListener('click', () => {
  document.getElementById('hist-overlay').classList.remove('show');
});
document.getElementById('hist-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove('show');
});

// ─── Atualizar / Logout / Init ────────────────────────────────────
document.getElementById('btnRefresh').addEventListener('click', loadFichas);

document.getElementById('btnLogout').addEventListener('click', async () => {
  await db.auth.signOut();
  window.location.href = 'login.html';
});

// ─── Votação: sessões ─────────────────────────────────────────────

let sessaoAtual = null;

async function loadVotingState() {
  const { data: config } = await db
    .from('votacao_config')
    .select('ativo, sessao_id')
    .eq('id', 1)
    .single();

  if (config?.sessao_id) {
    const { data: sessao } = await db
      .from('sessoes_votacao')
      .select('*')
      .eq('id', config.sessao_id)
      .single();
    sessaoAtual = sessao || null;
  } else {
    sessaoAtual = null;
  }

  updateVotingUI();
  await refreshVotingStats();
  await loadSessoes();
}

function updateVotingUI() {
  const controls = document.getElementById('votingControls');
  const status   = document.getElementById('votingStatus');
  const nomeEl   = document.getElementById('sessaoNome');

  controls.innerHTML = '';

  if (!sessaoAtual || sessaoAtual.status === 'encerrada') {
    status.textContent = 'Nenhuma votação ativa';
    status.className   = 'voting-status status-inactive';
    nomeEl.textContent = '';
    const btn = document.createElement('button');
    btn.className   = 'btn-gold-solid';
    btn.textContent = 'Iniciar Nova Votação';
    btn.addEventListener('click', iniciarVotacao);
    controls.appendChild(btn);

  } else if (sessaoAtual.status === 'ativa') {
    status.textContent = '● Votação em andamento';
    status.className   = 'voting-status status-active';
    nomeEl.textContent = sessaoAtual.nome;

    const btnPausar = document.createElement('button');
    btnPausar.className   = 'btn-sm';
    btnPausar.textContent = '⏸ Pausar';
    btnPausar.addEventListener('click', pausarVotacao);

    const btnEncerrar = document.createElement('button');
    btnEncerrar.className   = 'btn-danger-solid';
    btnEncerrar.textContent = 'Encerrar Votação';
    btnEncerrar.addEventListener('click', encerrarVotacao);

    controls.appendChild(btnPausar);
    controls.appendChild(btnEncerrar);

  } else if (sessaoAtual.status === 'pausada') {
    status.textContent = '⏸ Votação pausada';
    status.className   = 'voting-status status-paused';
    nomeEl.textContent = sessaoAtual.nome;

    const btnRetomar = document.createElement('button');
    btnRetomar.className   = 'btn-gold-solid';
    btnRetomar.textContent = '▶ Retomar';
    btnRetomar.addEventListener('click', retomarVotacao);

    const btnEncerrar = document.createElement('button');
    btnEncerrar.className   = 'btn-danger-solid';
    btnEncerrar.textContent = 'Encerrar Votação';
    btnEncerrar.addEventListener('click', encerrarVotacao);

    controls.appendChild(btnRetomar);
    controls.appendChild(btnEncerrar);
  }
}

async function refreshVotingStats() {
  if (!sessaoAtual) {
    document.getElementById('totalVotosNav').textContent = '—';
    document.getElementById('totalVotos').textContent    = '—';
    document.getElementById('avgNota').textContent       = '—';
    return;
  }

  const { data: votos } = await db
    .from('votos')
    .select('nota_evento')
    .eq('sessao_id', sessaoAtual.id);

  const lista = votos || [];
  document.getElementById('totalVotosNav').textContent = lista.length;
  document.getElementById('totalVotos').textContent    = lista.length;

  if (lista.length > 0) {
    const media = lista.reduce((s, v) => s + v.nota_evento, 0) / lista.length;
    document.getElementById('avgNota').textContent = media.toFixed(1) + ' / 5';
  } else {
    document.getElementById('avgNota').textContent = '—';
  }
}

// ─── Ações de sessão ──────────────────────────────────────────────

async function iniciarVotacao() {
  const nome = prompt('Nome desta sessão de votação:\n(ex: BM 2026 – Edição 1)');
  if (!nome?.trim()) return;

  const { data: sessao, error: errSessao } = await db
    .from('sessoes_votacao')
    .insert({ nome: nome.trim(), status: 'ativa' })
    .select()
    .single();

  if (errSessao) { alert('Erro ao criar sessão: ' + errSessao.message); return; }

  const { error } = await db
    .from('votacao_config')
    .update({ ativo: true, sessao_id: sessao.id, updated_at: new Date().toISOString() })
    .eq('id', 1);

  if (error) { alert('Erro ao iniciar votação: ' + error.message); return; }

  sessaoAtual = sessao;
  updateVotingUI();
  await refreshVotingStats();
  await loadSessoes();
}

async function pausarVotacao() {
  if (!confirm('Pausar a votação? O público não poderá votar enquanto estiver pausada.')) return;

  await db.from('votacao_config').update({ ativo: false, updated_at: new Date().toISOString() }).eq('id', 1);
  await db.from('sessoes_votacao').update({ status: 'pausada' }).eq('id', sessaoAtual.id);

  sessaoAtual.status = 'pausada';
  updateVotingUI();
  await loadSessoes();
}

async function retomarVotacao() {
  await db.from('votacao_config').update({ ativo: true, updated_at: new Date().toISOString() }).eq('id', 1);
  await db.from('sessoes_votacao').update({ status: 'ativa' }).eq('id', sessaoAtual.id);

  sessaoAtual.status = 'ativa';
  updateVotingUI();
  await loadSessoes();
}

async function encerrarVotacao() {
  const input = prompt('Para encerrar definitivamente esta sessão, digite ENCERRAR:');
  if (input === null) return;
  if (input !== 'ENCERRAR') { alert('Confirmação incorreta. A votação não foi encerrada.'); return; }

  await db.from('votacao_config')
    .update({ ativo: false, sessao_id: null, updated_at: new Date().toISOString() })
    .eq('id', 1);

  await db.from('sessoes_votacao')
    .update({ status: 'encerrada', encerrada_em: new Date().toISOString() })
    .eq('id', sessaoAtual.id);

  sessaoAtual = null;
  updateVotingUI();
  await refreshVotingStats();
  await loadSessoes();
}

// ─── Histórico de sessões ─────────────────────────────────────────

async function loadSessoes() {
  const { data: sessoes } = await db
    .from('sessoes_votacao')
    .select('*')
    .order('iniciada_em', { ascending: false });

  const { data: todosVotos } = await db.from('votos').select('sessao_id');
  const counts = {};
  (todosVotos || []).forEach(v => {
    if (v.sessao_id) counts[v.sessao_id] = (counts[v.sessao_id] || 0) + 1;
  });

  const tbody = document.getElementById('sessoesList');

  if (!sessoes?.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty">Nenhuma sessão registrada.</td></tr>`;
    return;
  }

  const statusLabel = { ativa: '● Ativa', pausada: '⏸ Pausada', encerrada: 'Encerrada' };
  const statusClass = { ativa: 'status-active', pausada: 'status-paused', encerrada: 'status-inactive' };

  tbody.innerHTML = sessoes.map(s => {
    const count     = counts[s.id] || 0;
    const encerrada = s.encerrada_em ? formatDate(s.encerrada_em) : '—';
    const canDelete = s.status === 'encerrada';
    return `
      <tr>
        <td><strong>${s.nome}</strong></td>
        <td><span class="voting-status ${statusClass[s.status]}" style="font-size:12px">${statusLabel[s.status]}</span></td>
        <td style="color:var(--muted);font-size:12px;white-space:nowrap">${formatDate(s.iniciada_em)}</td>
        <td style="color:var(--muted);font-size:12px;white-space:nowrap">${encerrada}</td>
        <td style="color:var(--gold)">${count} voto${count !== 1 ? 's' : ''}</td>
        <td>${canDelete
          ? `<button class="btn-action danger" data-id="${s.id}" data-nome="${s.nome.replace(/"/g, '&quot;')}">Excluir</button>`
          : '<span style="color:var(--border)">—</span>'
        }</td>
      </tr>`;
  }).join('');

  tbody.querySelectorAll('.btn-action.danger').forEach(btn => {
    btn.addEventListener('click', () => deleteSessao(btn.dataset.id, btn.dataset.nome));
  });
}

async function deleteSessao(id, nome) {
  const input = prompt(`Para excluir a sessão "${nome}" e todos os seus votos, digite EXCLUIR:\n\nEssa ação não pode ser desfeita.`);
  if (input === null) return;
  if (input !== 'EXCLUIR') { alert('Confirmação incorreta. A sessão não foi excluída.'); return; }

  const { error } = await db.from('sessoes_votacao').delete().eq('id', id);
  if (error) { alert('Erro ao excluir sessão: ' + error.message); return; }

  await loadSessoes();
  await refreshVotingStats();
}

// ─── Init ─────────────────────────────────────────────────────────

checkAuth().then(ok => { if (ok) { loadFichas(); loadVotingState(); } });
