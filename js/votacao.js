// ─── Helpers ──────────────────────────────────────────────────────

let sessaoId = null;

function showState(id) {
  ['stateLoading', 'stateClosed', 'stateForm', 'stateSuccess'].forEach(s => {
    document.getElementById(s).style.display = s === id ? 'block' : 'none';
  });
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3500);
}

function setError(id, visible) {
  document.getElementById(id).classList.toggle('visible', visible);
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ─── Init ─────────────────────────────────────────────────────────

async function init() {
  const { data: config, error: cfgErr } = await db
    .from('votacao_config')
    .select('ativo, sessao_id')
    .eq('id', 1)
    .single();

  if (cfgErr || !config?.ativo || !config?.sessao_id) {
    showState('stateClosed');
    return;
  }

  sessaoId = config.sessao_id;

  const { data: fichas, error: fichasErr } = await db
    .from('fichas')
    .select('drink')
    .order('drink');

  if (fichasErr || !fichas?.length) {
    showState('stateClosed');
    return;
  }

  const drinks = [...new Set(fichas.map(f => f.drink))].sort();
  renderDrinks(drinks);
  setupInteractions();
  showState('stateForm');
}

// ─── Render drinks ────────────────────────────────────────────────

function renderDrinks(drinks) {
  const grid = document.getElementById('drinksGrid');
  grid.innerHTML = drinks.map(drink => `
    <label class="opt-label">
      <input type="radio" name="drink" value="${drink.replace(/"/g, '&quot;')}" />
      <span class="dot"></span>
      <span>${drink}</span>
    </label>
  `).join('');

  grid.addEventListener('change', () => {
    grid.querySelectorAll('.opt-label').forEach(lbl => {
      lbl.classList.toggle('selected', lbl.querySelector('input').checked);
    });
    setError('err-drink', false);
  });
}

// ─── Interactions ─────────────────────────────────────────────────

function setupInteractions() {
  document.querySelectorAll('.nota-label').forEach(lbl => {
    lbl.querySelector('input').addEventListener('change', () => {
      document.querySelectorAll('.nota-label').forEach(l => l.classList.remove('selected'));
      lbl.classList.add('selected');
      setError('err-nota', false);
    });
  });

  document.getElementById('email').addEventListener('input', () => {
    setError('err-email', false);
    document.getElementById('email').classList.remove('error');
  });

  document.getElementById('emailConfirm').addEventListener('input', () => {
    setError('err-emailConfirm', false);
    document.getElementById('emailConfirm').classList.remove('error');
  });

  document.getElementById('voteForm').addEventListener('submit', submitVote);
}

// ─── Submit ───────────────────────────────────────────────────────

async function submitVote(e) {
  e.preventDefault();

  const email        = document.getElementById('email').value.trim().toLowerCase();
  const emailConfirm = document.getElementById('emailConfirm').value.trim().toLowerCase();
  const drink        = document.querySelector('input[name="drink"]:checked')?.value;
  const nota         = document.querySelector('input[name="nota"]:checked')?.value;
  const oQueGostou   = document.getElementById('oQueGostou').value.trim();
  const comentario   = document.getElementById('comentario').value.trim();

  let valid = true;

  if (!validEmail(email)) {
    setError('err-email', true);
    document.getElementById('email').classList.add('error');
    valid = false;
  } else {
    setError('err-email', false);
    document.getElementById('email').classList.remove('error');
  }

  if (!emailConfirm || emailConfirm !== email) {
    setError('err-emailConfirm', true);
    document.getElementById('emailConfirm').classList.add('error');
    valid = false;
  } else {
    setError('err-emailConfirm', false);
    document.getElementById('emailConfirm').classList.remove('error');
  }

  if (!drink) { setError('err-drink', true); valid = false; }
  else setError('err-drink', false);

  if (!nota) { setError('err-nota', true); valid = false; }
  else setError('err-nota', false);

  if (!valid) {
    document.querySelector('.error-msg.visible')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const btn = document.getElementById('btnVotar');
  btn.disabled = true;
  btn.textContent = 'Enviando...';

  const { error } = await db.from('votos').insert({
    email,
    drink_votado:  drink,
    o_que_gostou:  oQueGostou  || null,
    nota_evento:   parseInt(nota),
    comentario:    comentario  || null,
    sessao_id:     sessaoId,
  });

  if (error) {
    btn.disabled = false;
    btn.textContent = 'Enviar Voto';

    const isDuplicate = error.code === '23505'
      || error.message?.includes('duplicate')
      || error.message?.includes('unique');

    if (isDuplicate) {
      toast('Este e-mail já registrou um voto. Obrigado!');
    } else {
      toast('Erro ao registrar voto. Tente novamente.');
      console.error(error);
    }
    return;
  }

  showState('stateSuccess');
}

init();
