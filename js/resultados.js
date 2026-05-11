let allVotos     = [];
let sessaoAtual  = null;

// ─── Auth check ───────────────────────────────────────────────────
async function checkAuth() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { window.location.href = 'login.html'; return false; }
  if (session.user.user_metadata?.role !== 'admin') { window.location.href = 'login.html'; return false; }
  return true;
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// ─── Carregar sessões ─────────────────────────────────────────────
async function loadSessoes() {
  const { data: sessoes } = await db
    .from('sessoes_votacao')
    .select('*')
    .order('iniciada_em', { ascending: false });

  const select = document.getElementById('sessaoSelect');

  if (!sessoes?.length) {
    select.innerHTML = '<option value="">Nenhuma sessão registrada</option>';
    renderEmpty();
    return;
  }

  const statusLabel = { ativa: '● Ativa', pausada: '⏸ Pausada', encerrada: 'Encerrada' };

  select.innerHTML = sessoes.map(s =>
    `<option value="${s.id}">[${statusLabel[s.status]}] ${s.nome} — ${formatDate(s.iniciada_em)}</option>`
  ).join('');

  // Prioriza sessão ativa/pausada, senão pega a mais recente
  const sessaoViva = sessoes.find(s => s.status === 'ativa' || s.status === 'pausada');
  const defaultId  = sessaoViva ? sessaoViva.id : sessoes[0].id;
  select.value = defaultId;

  await loadVotingStatus(sessoes.find(s => s.id === defaultId));
  await loadVotos(defaultId);

  select.addEventListener('change', async () => {
    const escolhida = sessoes.find(s => s.id === select.value);
    await loadVotingStatus(escolhida);
    await loadVotos(select.value);
    document.getElementById('searchInput').value = '';
  });
}

// ─── Status da sessão selecionada ─────────────────────────────────
async function loadVotingStatus(sessao) {
  const badge = document.getElementById('votingBadge');
  if (!sessao) { badge.className = 'status-badge inactive'; badge.innerHTML = '<span class="dot"></span>Sem sessão'; return; }

  const map = {
    ativa:     { cls: 'active',   txt: 'Votação em andamento' },
    pausada:   { cls: 'paused',   txt: 'Votação pausada' },
    encerrada: { cls: 'inactive', txt: 'Votação encerrada' },
  };
  const { cls, txt } = map[sessao.status] || map.encerrada;
  badge.className = `status-badge ${cls}`;
  badge.innerHTML = `<span class="dot"></span>${txt}`;
}

// ─── Carregar votos da sessão ─────────────────────────────────────
async function loadVotos(sessaoId) {
  if (!sessaoId) { renderEmpty(); return; }

  const { data, error } = await db
    .from('votos')
    .select('*')
    .eq('sessao_id', sessaoId)
    .order('created_at', { ascending: false });

  if (error) { console.error(error); return; }

  allVotos = data || [];
  renderStats(allVotos);
  renderRanking(allVotos);
  renderTable(allVotos);
}

// ─── Stats ────────────────────────────────────────────────────────
function renderStats(votos) {
  document.getElementById('totalVotos').textContent  = votos.length || '0';
  document.getElementById('totalDrinks').textContent = votos.length ? new Set(votos.map(v => v.drink_votado)).size : '—';

  if (votos.length > 0) {
    const media = votos.reduce((s, v) => s + v.nota_evento, 0) / votos.length;
    document.getElementById('avgNota').textContent = media.toFixed(1) + ' / 5';
  } else {
    document.getElementById('avgNota').textContent = '—';
  }
}

// ─── Ranking ──────────────────────────────────────────────────────
function renderRanking(votos) {
  const container = document.getElementById('rankingContainer');

  if (!votos.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">🗳️</div>
        <h3>Nenhum voto registrado nesta sessão.</h3>
      </div>`;
    return;
  }

  const counts  = {};
  votos.forEach(v => { counts[v.drink_votado] = (counts[v.drink_votado] || 0) + 1; });
  const sorted   = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const maxVotos = sorted[0][1];
  const medals   = ['🥇', '🥈', '🥉'];

  container.innerHTML = sorted.map(([drink, count], i) => {
    const pct    = Math.round((count / votos.length) * 100);
    const barPct = Math.round((count / maxVotos) * 100);
    return `
      <div class="rank-row">
        <div class="rank-pos">${medals[i] || `${i + 1}.`}</div>
        <div class="rank-drink">${drink}</div>
        <div class="rank-bar-wrap"><div class="rank-bar" style="width:${barPct}%"></div></div>
        <div class="rank-count">${count} voto${count !== 1 ? 's' : ''} &nbsp;(${pct}%)</div>
      </div>`;
  }).join('');
}

// ─── Tabela ───────────────────────────────────────────────────────
function renderTable(votos) {
  const tbody = document.getElementById('votosBody');

  if (!votos.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty">Nenhum voto encontrado.</td></tr>`;
    return;
  }

  tbody.innerHTML = votos.map((v, i) => {
    const estrelas = '★'.repeat(v.nota_evento) + '☆'.repeat(5 - v.nota_evento);
    return `
      <tr>
        <td style="color:var(--muted)">${i + 1}</td>
        <td style="font-size:12px">${v.email}</td>
        <td style="color:var(--gold);font-weight:600">${v.drink_votado}</td>
        <td><span class="stars-gold">${estrelas}</span> <span style="color:var(--muted);font-size:12px">${v.nota_evento}</span></td>
        <td style="color:var(--muted);font-size:12px;max-width:200px">${v.o_que_gostou || '—'}</td>
        <td style="color:var(--muted);font-size:12px;max-width:200px">${v.comentario || '—'}</td>
        <td style="color:var(--muted);font-size:12px;white-space:nowrap">${formatDate(v.created_at)}</td>
      </tr>`;
  }).join('');
}

function renderEmpty() {
  renderStats([]);
  document.getElementById('rankingContainer').innerHTML = `
    <div class="empty-state"><div class="icon">🗳️</div><h3>Nenhum voto registrado.</h3></div>`;
  document.getElementById('votosBody').innerHTML =
    `<tr><td colspan="7" class="empty">Nenhum voto encontrado.</td></tr>`;
}

// ─── Busca ────────────────────────────────────────────────────────
document.getElementById('searchInput').addEventListener('input', function () {
  const q = this.value.toLowerCase();
  renderTable(allVotos.filter(v =>
    v.email.toLowerCase().includes(q) || v.drink_votado.toLowerCase().includes(q)
  ));
});

// ─── Exportar CSV ─────────────────────────────────────────────────
document.getElementById('btnCSV').addEventListener('click', () => {
  if (!allVotos.length) return;
  const headers = ['E-mail', 'Drink Votado', 'Nota Evento', 'O que Gostou', 'Comentário', 'Data/Hora'];
  const rows = allVotos.map(v => [
    `"${v.email}"`,
    `"${v.drink_votado}"`,
    v.nota_evento,
    `"${(v.o_que_gostou || '').replace(/"/g, '""')}"`,
    `"${(v.comentario   || '').replace(/"/g, '""')}"`,
    `"${formatDate(v.created_at)}"`,
  ].join(','));
  const blob = new Blob(['﻿' + [headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'votos-bartenders-meet.csv';
  a.click();
});

// ─── Atualizar / Logout ───────────────────────────────────────────
document.getElementById('btnRefresh').addEventListener('click', loadSessoes);

document.getElementById('btnLogout').addEventListener('click', async () => {
  await db.auth.signOut();
  window.location.href = 'login.html';
});

// ─── Init ─────────────────────────────────────────────────────────
checkAuth().then(ok => { if (ok) loadSessoes(); });
