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

checkAuth().then(ok => { if (ok) loadFichas(); });
