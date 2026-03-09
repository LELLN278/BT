const REDIRECT = { admin: 'admin.html', bar: 'bar.html', jurados: 'jurados.html' };

function redirect(user) {
  const role = user.user_metadata?.role;
  window.location.href = REDIRECT[role] || 'admin.html';
}

// Se já está logado, redireciona
db.auth.getSession().then(({ data: { session } }) => {
  if (session) redirect(session.user);
});

document.getElementById('btnLogin').addEventListener('click', async () => {
  const email = document.getElementById('email').value.trim();
  const senha = document.getElementById('senha').value;
  const err   = document.getElementById('errMsg');
  const btn   = document.getElementById('btnLogin');

  err.classList.remove('show');
  btn.disabled = true;
  btn.textContent = 'Entrando...';

  const { data, error } = await db.auth.signInWithPassword({ email, password: senha });

  if (error) {
    err.textContent = 'E-mail ou senha incorretos.';
    err.classList.add('show');
    btn.disabled = false;
    btn.textContent = 'Entrar';
    return;
  }

  redirect(data.user);
});

document.getElementById('senha').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('btnLogin').click();
});
