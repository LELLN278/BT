let allFichas = [];

async function checkAuth() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { window.location.href = 'login.html'; return false; }
  const role = session.user.user_metadata?.role;
  if (!['admin', 'bar'].includes(role)) { window.location.href = 'login.html'; return false; }
  return true;
}

async function loadFichas() {
  const { data, error } = await db.from('fichas').select('*').order('created_at', { ascending: true });
  if (error) { console.error(error); return; }
  allFichas = data || [];
  currentFichas = allFichas;
  render(allFichas);
}

function render(fichas) {
  const grid = document.getElementById('grid');
  if (!fichas.length) {
    grid.innerHTML = '<div class="empty">Nenhuma ficha encontrada.</div>';
    return;
  }
  grid.innerHTML = fichas.map((f, idx) => {
    const ings = Array.isArray(f.ingredientes) ? f.ingredientes : [];
    const tecs = Array.isArray(f.tecnica) ? f.tecnica : [f.tecnica];
    return `
      <div class="card" data-idx="${idx}">
        <div class="card-head">
          <div class="drink">${f.drink}</div>
          <div class="competidor">${f.competidor}${f.codigo ? ` · <span style="color:var(--gold);letter-spacing:2px">${f.codigo}</span>` : ''}</div>
        </div>
        <div class="card-body">
          <div class="section-lbl">Ingredientes</div>
          <ul class="ing-list">
            ${ings.map(i => `<li><span class="ing-ml">${i.ml} ml</span><span>${i.nome}</span></li>`).join('')}
          </ul>
          <div class="section-lbl">Execução</div>
          <div class="meta">
            <span class="tag">🥃 ${f.copo}</span>
            ${tecs.map(t => `<span class="tag">${t}</span>`).join('')}
            <span class="tag">${f.coagem}</span>
          </div>
          <div class="section-lbl">Modo de Preparo</div>
          <div class="preparo-text">${f.preparo}</div>
        </div>
      </div>`;
  }).join('');

  document.querySelectorAll('.card').forEach(card => {
    card.addEventListener('click', () => openBarModal(currentFichas[+card.dataset.idx]));
  });
}

let currentFichas = [];

function openBarModal(f) {
  const ings = Array.isArray(f.ingredientes) ? f.ingredientes : [];
  const tecs = Array.isArray(f.tecnica) ? f.tecnica : [f.tecnica];

  document.getElementById('bm-drink').textContent = f.drink;
  document.getElementById('bm-competidor').textContent =
    f.competidor + (f.codigo ? ` · ${f.codigo}` : '');

  document.getElementById('bm-ingredientes').innerHTML =
    ings.map(i => `<li><span class="ing-ml">${i.ml} ml</span><span>${i.nome}</span></li>`).join('');

  document.getElementById('bm-meta').innerHTML =
    `<span class="tag">🥃 ${f.copo}</span>` +
    tecs.map(t => `<span class="tag">${t}</span>`).join('') +
    `<span class="tag">${f.coagem}</span>`;

  const passos = f.preparo
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0);

  document.getElementById('bm-preparo').innerHTML = passos
    .map((p, i) => `<li><span class="step-num">${i + 1}</span><span>${p}</span></li>`)
    .join('');

  document.getElementById('bar-modal-overlay').classList.add('show');
}

document.getElementById('searchInput').addEventListener('input', function () {
  const q = this.value.toLowerCase();
  currentFichas = allFichas.filter(f =>
    f.drink.toLowerCase().includes(q) || f.competidor.toLowerCase().includes(q)
  );
  render(currentFichas);
});

// Fechar modal
document.getElementById('bmClose').addEventListener('click', () => {
  document.getElementById('bar-modal-overlay').classList.remove('show');
});
document.getElementById('bar-modal-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove('show');
});

document.getElementById('btnLogout').addEventListener('click', async () => {
  await db.auth.signOut();
  window.location.href = 'login.html';
});

checkAuth().then(ok => { if (ok) loadFichas(); });
