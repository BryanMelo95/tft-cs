// Utilitários comuns a todas as páginas do site.
const TFT = (() => {
  const PAGES = [
    ['index.html', 'Início'],
    ['posicionamento.html', 'Posicionamento'],
    ['campeonatos.html', 'Campeonatos'],
    ['elenco.html', 'Elenco']
  ];

  const MAP_STATUS = {
    pick: { label: 'Pick', k: 'var(--pick)' },
    open: { label: 'Em aberto', k: 'var(--open)' },
    ban: { label: 'Ban', k: 'var(--ban)' },
    insta: { label: 'Insta-ban', k: 'var(--ban)' }
  };

  const TOURNAMENT_STATUS = {
    'agendado': { label: 'Agendado', k: 'var(--open)' },
    'em andamento': { label: 'Em andamento', k: 'var(--brand)' },
    'encerrado': { label: 'Encerrado', k: '#5b626c' }
  };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Só aceita links https, para um dado mal preenchido não virar um link perigoso.
  const safeUrl = u => (/^https:\/\//i.test(u || '') ? u : '');

  const load = async name => {
    const res = await fetch(`data/${name}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Não foi possível carregar data/${name}.json (${res.status}).`);
    return res.json();
  };

  const badge = (map, key) => {
    const s = map[key];
    return s ? `<span class="st" style="--k:${s.k}">${esc(s.label)}</span>` : '';
  };

  const dot = p => `<span class="dot" style="--c:${esc(p.color)}" aria-hidden="true">${esc(p.name[0].toUpperCase())}</span>`;

  // Data "AAAA-MM-DD" lida como data local (sem deslocar o dia por fuso).
  const fmtDate = iso => {
    const [y, m, d] = String(iso).split('-').map(Number);
    if (!y || !m || !d) return esc(iso);
    return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const result = (us, them) => {
    if (!Number.isFinite(us) || !Number.isFinite(them)) return null;
    return us > them ? 'v' : us < them ? 'd' : 'e';
  };

  const header = () => {
    const here = location.pathname.split('/').pop() || 'index.html';
    const el = document.getElementById('top');
    el.className = 'top';
    el.innerHTML = `<div class="wrap">
      <a class="logo" href="index.html"><img src="assets/tft.webp" alt="" width="44" height="44">TFT</a>
      <nav class="menu" aria-label="Seções">${PAGES.map(([href, label]) =>
        `<a href="${href}"${href === here ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    </div>`;
  };

  const fail = (el, err) => {
    console.error(err);
    el.innerHTML = `<p class="err">${esc(err.message)} Se você abriu o arquivo direto do computador, abra pelo endereço do site.</p>`;
  };

  return { MAP_STATUS, TOURNAMENT_STATUS, esc, safeUrl, load, badge, dot, fmtDate, result, header, fail };
})();
