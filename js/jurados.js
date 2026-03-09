let allFichas = [];

async function checkAuth() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { window.location.href = 'login.html'; return false; }
  const role = session.user.user_metadata?.role;
  if (!['admin', 'jurados'].includes(role)) { window.location.href = 'login.html'; return false; }
  return true;
}

async function loadFichas() {
  const { data, error } = await db.from('fichas').select('*').order('created_at', { ascending: true });
  if (error) { console.error(error); return; }
  allFichas = data || [];
  render(allFichas);
}

function render(fichas) {
  const lista = document.getElementById('lista');
  if (!fichas.length) {
    lista.innerHTML = '<div class="empty">Nenhuma ficha encontrada.</div>';
    return;
  }
  lista.innerHTML = fichas.map((f, i) => {
    const ings = Array.isArray(f.ingredientes) ? f.ingredientes : [];
    const tecs = Array.isArray(f.tecnica) ? f.tecnica : [f.tecnica];
    return `
      <div class="ficha-card">
        <div class="ficha-head">
          <div>
            <div class="drink">${f.drink}</div>
            <div class="competidor">${f.competidor}${f.codigo ? ` · <span style="letter-spacing:2px">${f.codigo}</span>` : ''}</div>
          </div>
          <div class="ficha-num">${String(i + 1).padStart(2, '0')}</div>
        </div>
        <div class="ficha-body">
          <div class="section">
            <div class="section-lbl">Ingredientes</div>
            <ul class="ing-list">
              ${ings.map(ing => `<li><span class="ing-ml">${ing.ml} ml</span><span>${ing.nome}</span></li>`).join('')}
            </ul>
          </div>
          <div class="section">
            <div class="section-lbl">Execução</div>
            <div class="info-row">
              <div class="info-item"><div class="lbl">Copo</div><div class="val">${f.copo}</div></div>
              <div class="info-item"><div class="lbl">Técnica</div><div class="tags">${tecs.map(t => `<span class="tag">${t}</span>`).join('')}</div></div>
              <div class="info-item"><div class="lbl">Coagem</div><div class="val">${f.coagem}</div></div>
            </div>
          </div>
          <div class="preparo-full">
            <div class="section-lbl">Modo de Preparo</div>
            <div class="preparo-text">${f.preparo}</div>
          </div>
        </div>
      </div>`;
  }).join('');
}

document.getElementById('searchInput').addEventListener('input', function () {
  const q = this.value.toLowerCase();
  render(allFichas.filter(f =>
    f.drink.toLowerCase().includes(q) || f.competidor.toLowerCase().includes(q)
  ));
});

document.getElementById('btnLogout').addEventListener('click', async () => {
  await db.auth.signOut();
  window.location.href = 'login.html';
});

checkAuth().then(ok => { if (ok) loadFichas(); });
