let ingredientCount = 0;
let lastPDFData     = null;

const list         = document.getElementById('ingredientList');
const btnAdd       = document.getElementById('btnAdd');
const countDisplay = document.getElementById('countDisplay');
const preparo      = document.getElementById('preparo');
const charCount    = document.getElementById('charCount');

// ─── Ingredientes ─────────────────────────────────────────────────
function updateCount() {
  countDisplay.textContent = ingredientCount;
  btnAdd.disabled = ingredientCount >= 8;
}

function addIngredient() {
  if (ingredientCount >= 8) return;
  ingredientCount++;
  const idx = ingredientCount;

  const row = document.createElement('div');
  row.className = 'ingredient-row';
  row.dataset.id = idx;
  row.innerHTML = `
    <span class="num">${idx}</span>
    <input type="number" placeholder="ml" min="0" max="9999" step="1" class="ing-ml" />
    <input type="text" placeholder="Nome do insumo" maxlength="60" class="ing-nome" />
    <button type="button" class="btn-remove" title="Remover">✕</button>
  `;

  row.querySelector('.btn-remove').addEventListener('click', () => {
    row.remove();
    ingredientCount--;
    document.querySelectorAll('.ingredient-row').forEach((r, i) => {
      r.querySelector('.num').textContent = i + 1;
    });
    updateCount();
  });

  list.appendChild(row);
  updateCount();
  row.querySelector('.ing-ml').focus();
}

btnAdd.addEventListener('click', addIngredient);
addIngredient(); addIngredient(); addIngredient();

// ─── Técnica "Outra" ──────────────────────────────────────────────
document.getElementById('outraCheck').addEventListener('change', function () {
  document.getElementById('outraField').classList.toggle('visible', this.checked);
});

// ─── Highlight opções selecionadas ───────────────────────────────
document.querySelectorAll('.opt-label input').forEach(input => {
  input.addEventListener('change', () => {
    if (input.type === 'radio') {
      document.querySelectorAll(`input[name="${input.name}"]`).forEach(r => {
        r.closest('.opt-label').classList.remove('selected');
      });
    }
    input.closest('.opt-label').classList.toggle('selected', input.checked);
  });
});

// ─── Contador de caracteres ───────────────────────────────────────
preparo.addEventListener('input', () => {
  const len = preparo.value.trim().length;
  charCount.textContent = `${len} caracteres`;
  charCount.classList.remove('warn');
});

// ─── Toast ────────────────────────────────────────────────────────
function showToast(msg, duration = 3000) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), duration);
}

// ─── Helpers de erro ─────────────────────────────────────────────
function showErr(id) { document.getElementById(id).classList.add('visible'); }
function hideErr(id) { document.getElementById(id).classList.remove('visible'); }

// ─── Coletar dados ────────────────────────────────────────────────
function collectData() {
  const competidor = document.getElementById('competidor').value.trim();
  const drink      = document.getElementById('drink').value.trim();

  const ingredientes = [];
  document.querySelectorAll('.ingredient-row').forEach(r => {
    const ml   = r.querySelector('.ing-ml').value.trim();
    const nome = r.querySelector('.ing-nome').value.trim();
    if (ml && nome) ingredientes.push({ ml, nome });
  });

  const copo   = document.querySelector('input[name="copo"]:checked')?.value || '';
  const coagem = document.querySelector('input[name="coagem"]:checked')?.value || '';

  const tecnicas = [];
  document.querySelectorAll('input[name="tecnica"]:checked').forEach(cb => {
    if (cb.value === 'Outra') {
      const txt = document.getElementById('outraText').value.trim();
      tecnicas.push(txt ? `Outra: ${txt}` : 'Outra');
    } else {
      tecnicas.push(cb.value);
    }
  });

  return { competidor, drink, ingredientes, copo, coagem, tecnicas, preparo: preparo.value.trim() };
}

// ─── Validação ────────────────────────────────────────────────────
function validate(data) {
  let ok = true;
  ['err-competidor','err-drink','err-ingredientes','err-copo','err-coagem','err-tecnica','err-preparo']
    .forEach(hideErr);

  if (!data.competidor)               { showErr('err-competidor');  ok = false; }
  if (!data.drink)                    { showErr('err-drink');       ok = false; }
  if (data.ingredientes.length < 3)   { showErr('err-ingredientes'); ok = false; }
  if (!data.copo)                     { showErr('err-copo');        ok = false; }
  if (!data.coagem)                   { showErr('err-coagem');      ok = false; }
  if (data.tecnicas.length === 0)     { showErr('err-tecnica');     ok = false; }
  if (!data.preparo)                  { showErr('err-preparo');     ok = false; }

  return ok;
}

// ─── Envio de e-mail ──────────────────────────────────────────────
async function enviarEmail(data) {
  const ingredientesFormatados = data.ingredientes
    .map((ing, i) => `${i + 1}. ${ing.ml} ml — ${ing.nome}`)
    .join('\n');

  return emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
    name:    data.competidor,
    title:   `Ficha Técnica: ${data.drink}`,
    message:
      `DRINK: ${data.drink}\n\n` +
      `INGREDIENTES:\n${ingredientesFormatados}\n\n` +
      `COPO: ${data.copo}\n` +
      `TÉCNICA: ${data.tecnicas.join(', ')}\n` +
      `COAGEM: ${data.coagem}\n\n` +
      `MODO DE PREPARO:\n${data.preparo}`,
    email: ORG_EMAIL,
  });
}

// ─── Submit ───────────────────────────────────────────────────────
document.getElementById('fichaForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const data = collectData();
  if (!validate(data)) {
    showToast('Corrija os campos destacados em vermelho.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  const btn = document.getElementById('btnSubmit');
  btn.disabled = true;
  btn.textContent = 'Enviando...';

  try {
    const codigo = 'BM-' + Math.random().toString(36).substring(2, 6).toUpperCase();

    const { error: dbError } = await db.from('fichas').insert({
      competidor:   data.competidor,
      drink:        data.drink,
      ingredientes: data.ingredientes,
      copo:         data.copo,
      tecnica:      data.tecnicas,
      coagem:       data.coagem,
      preparo:      data.preparo,
      codigo:       codigo,
    });
    if (dbError) console.warn('Supabase:', dbError.message);

    document.getElementById('codigoDisplay').textContent = codigo;

    const doc = buildPDF(data);
    lastPDFData = { doc, nome: data.drink };

    try {
      await enviarEmail(data);
    } catch (emailErr) {
      console.warn('EmailJS:', emailErr);
    }

    document.getElementById('modal-overlay').classList.add('show');

  } catch (err) {
    console.error(err);
    showToast('Erro ao processar a ficha. Tente novamente.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Finalizar e Enviar Ficha';
  }
});

// ─── Download PDF ─────────────────────────────────────────────────
document.getElementById('btnDownloadPDF').addEventListener('click', () => {
  if (lastPDFData) {
    lastPDFData.doc.save(`ficha-${lastPDFData.nome.replace(/\s+/g, '_')}.pdf`);
  }
});

// ─── Nova ficha ───────────────────────────────────────────────────
document.getElementById('btnNova').addEventListener('click', () => {
  document.getElementById('modal-overlay').classList.remove('show');
  document.getElementById('fichaForm').reset();
  list.innerHTML = '';
  ingredientCount = 0;
  updateCount();
  addIngredient(); addIngredient(); addIngredient();
  document.querySelectorAll('.opt-label').forEach(l => l.classList.remove('selected'));
  document.getElementById('outraField').classList.remove('visible');
  charCount.textContent = '0 / 300 caracteres mínimos';
  charCount.classList.remove('warn');
  lastPDFData = null;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
