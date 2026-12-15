// Utilitários comuns a todas as páginas do site.
const TFT = (() => {
  const PAGES = [
    ['index.html', 'Início'],
    ['posicionamento.html', 'Posicionamento'],
    ['campeonatos.html', 'Campeonatos'],
    ['elenco.html', 'Elenco'],
    ['registrar.html', 'Registrar']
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

  // Campeonatos e players vêm do banco (Firebase). Se o banco estiver vazio ou fora do ar,
  // o site usa os arquivos data/*.json, que ficam como reserva.
  const FIREBASE = new URL('firebase.js', document.currentScript.src).href;
  const FROM_DB = { team: 'players', tournaments: 'tournaments' };
  const byOrder = (a, b) => (a.order ?? 99) - (b.order ?? 99) || String(a.name).localeCompare(String(b.name));

  const fromDb = async name => {
    const { readAll } = await import(FIREBASE);
    const rows = await Promise.race([
      readAll(FROM_DB[name]),
      new Promise((_, no) => setTimeout(() => no(new Error('O banco demorou para responder.')), 8000))
    ]);
    if (!rows.length) return null;
    return name === 'team' ? { name: 'TFT', tagline: 'Tá Faltando Treino', players: rows.sort(byOrder) } : rows;
  };

  const load = async name => {
    if (FROM_DB[name]) {
      try {
        const data = await fromDb(name);
        if (data) return data;
      } catch (err) {
        console.warn('Banco indisponível; usando os arquivos de reserva.', err);
      }
    }
    const res = await fetch(`data/${name}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Não foi possível carregar data/${name}.json (${res.status}).`);
    return res.json();
  };

  const badge = (map, key) => {
    const s = map[key];
    return s ? `<span class="st" style="--k:${s.k}">${esc(s.label)}</span>` : '';
  };

  // photo = true mostra a foto do perfil (se houver) com a borda na cor do player; no radar fica a inicial.
  const dot = (p, photo = false) => photo && p.avatar
    ? `<span class="dot pic" style="--c:${esc(p.color)}" aria-hidden="true"><img src="${esc(p.avatar)}" alt="" loading="lazy"></span>`
    : `<span class="dot" style="--c:${esc(p.color)}" aria-hidden="true">${esc(p.name[0].toUpperCase())}</span>`;

  // Data "AAAA-MM-DD" lida como data local (sem deslocar o dia por fuso).
  const fmtDate = iso => {
    const [y, m, d] = String(iso).split('-').map(Number);
    if (!y || !m || !d) return esc(iso);
    return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // "15 de dez. de 2026" ou "15 de dez. de 2026 a 22 de dez. de 2026" quando o campeonato tem fim.
  const period = t => t.end && t.end !== t.date ? `${fmtDate(t.date)} a ${fmtDate(t.end)}` : fmtDate(t.date);

  // Hoje em "AAAA-MM-DD", no fuso de quem está vendo.
  const today = () => new Date().toLocaleDateString('sv');

  // Próximo jogo sem placar, de hoje em diante.
  const nextMatch = t => (t.matches || [])
    .filter(x => x.date >= today() && !Number.isFinite(x.us))
    .sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`))[0];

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

  return { MAP_STATUS, TOURNAMENT_STATUS, FIREBASE, byOrder, esc, safeUrl, load, badge, dot, fmtDate, period, today, nextMatch, result, header, fail };
})();
