// Utilitários comuns a todas as páginas do site.
const TFT = (() => {
  const PAGES = [
    ['./', 'Início'],
    ['posicionamento', 'Posicionamento'],
    ['tatico', 'Mapa tático'],
    ['livro', 'Livro tático'],
    ['campeonatos', 'Campeonatos'],
    ['demos', 'Demos'],
    ['elenco', 'Elenco']
  ];

  // Classificação do mapa no veto (o capitão escolhe no Admin).
  // "short" é a etiqueta curta do menu de mapas (Pick, Semi-pick, Ban, Insta-ban).
  const MAP_STATUS = {
    open: { label: 'Em aberto', short: 'Semi-pick', k: 'var(--open)' },
    pick: { label: 'Jogamos bem', short: 'Pick', k: 'var(--pick)' },
    meh: { label: 'Jogamos mais ou menos', short: 'Semi-pick', k: '#b5651d' },
    ban: { label: 'Somos uma bosta', short: 'Ban', k: 'var(--ban)' },
    insta: { label: 'Insta-ban', short: 'Insta-ban', k: '#7a1610' }
  };
  const mapTag = st => { const s = MAP_STATUS[st]; return s ? `<span class="st" style="--k:${s.k}">${esc(s.short)}</span>` : ''; };
  // Botão de mapa com a imagem do jogo, o nome e a etiqueta curta. extra = atributos do botão.
  const mapCard = (m, extra = '', after = '') =>
    `<button class="mapcard${inRotation(m) ? '' : ' out'}" type="button" ${extra} style="background-image:url('assets/maps/${esc(m.id)}.webp')"><span>${esc(m.name)}${after}</span>${inRotation(m) ? mapTag(m.status) : '<span class="st" style="--k:#5b626c">Fora do pool</span>'}</button>`;
  // Menu de mapas: primeiro os do map pool, depois os de fora; cada grupo em ordem alfabética.
  const poolFirst = maps => [...maps.filter(m => inRotation(m)).sort(byName), ...maps.filter(m => !inRotation(m)).sort(byName)];
  // Mapas da rotação (o que está fora só aparece no Admin), em ordem alfabética.
  const inRotation = m => m.rotation !== false;
  const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR');

  const TOURNAMENT_STATUS = {
    'agendado': { label: 'Agendado', k: 'var(--open)' },
    'em andamento': { label: 'Em andamento', k: 'var(--brand)' },
    'encerrado': { label: 'Encerrado', k: '#5b626c' }
  };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Só aceita links https, para um dado mal preenchido não virar um link perigoso.
  const safeUrl = u => (/^https:\/\//i.test(u || '') ? u : '');

  // Elenco e campeonatos vêm do banco (Firestore, projeto tft-cs), lido pela API REST pública,
  // sem baixar o SDK. Banco vazio ou fora do ar: o site usa data/*.json, que ficam de reserva.
  const DB_URL = 'https://firestore.googleapis.com/v1/projects/tft-cs/databases/(default)/documents/';
  const DB_KEY = 'AIzaSyCxVPw2HdXgZ6tNOv9EEvyMhbkpSThgR3I';
  const FROM_DB = { team: 'players', tournaments: 'tournaments', maps: 'maps' };

  // Converte o formato tipado da API REST ({stringValue: "x"}) em valores comuns.
  const fsValue = v => {
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsValue);
    if ('mapValue' in v) return fsFields(v.mapValue.fields || {});
    return null;
  };
  const fsFields = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, fsValue(v)]));

  const byOrder = (a, b) => (a.order ?? 99) - (b.order ?? 99) || String(a.name).localeCompare(String(b.name));

  const fromDb = async name => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    try {
      const res = await fetch(`${DB_URL}${FROM_DB[name]}?pageSize=300&key=${DB_KEY}`, { signal: ctl.signal, cache: 'no-cache' });
      if (!res.ok) throw new Error(`Banco respondeu ${res.status}`);
      const rows = ((await res.json()).documents || [])
        .map(d => ({ id: d.name.split('/').pop(), ...fsFields(d.fields || {}) }));
      if (!rows.length) return null;
      if (name === 'team') return { name: 'TFT', tagline: 'Tá Faltando Treino', players: rows.sort(byOrder) };
      if (name === 'maps') {
        // Cada mapa é um documento; as observações do veto ficam no documento "_veto".
        const veto = rows.find(r => r.id === '_veto') || {};
        const maps = rows.filter(r => r.id !== '_veto').sort(byName);
        return maps.length ? { veto_notes: { pick: veto.pick || '', open: veto.open || '', ban: veto.ban || '' }, maps } : null;
      }
      return rows;
    } finally { clearTimeout(timer); }
  };

  // Lê uma coleção pública do banco (lista vazia se não houver nada).
  const readCollection = async name => {
    const res = await fetch(`${DB_URL}${name}?pageSize=300&key=${DB_KEY}`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Não consegui ler ${name} do banco (${res.status}).`);
    return ((await res.json()).documents || []).map(d => ({ id: d.name.split('/').pop(), ...fsFields(d.fields || {}) }));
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
    const data = await res.json();
    if (name === 'maps') data.maps.sort(byName);
    return data;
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

  const result = (us, them) => {
    if (!Number.isFinite(us) || !Number.isFinite(them)) return null;
    return us > them ? 'v' : us < them ? 'd' : 'e';
  };

  const FORMAT_LABEL = { md1: 'MD1', md3: 'MD3', md5: 'MD5' };

  // Resultado de um jogo (série). Cada mapa tem o próprio placar de rounds.
  // MD1: o placar é o do mapa. MD3/MD5: o placar é de mapas ganhos, e a série só
  // tem resultado quando alguém fecha (2 em MD3, 3 em MD5).
  // Aceita também o formato antigo, com "map", "us" e "them" direto no jogo.
  const series = x => {
    const fmt = FORMAT_LABEL[x.format] ? x.format : 'md1';
    const raw = x.maps || ((x.map || Number.isFinite(x.us)) ? [{ map: x.map, us: x.us, them: x.them }] : []);
    const maps = raw.map(m => ({ ...m, r: result(m.us, m.them) }));
    const played = maps.filter(m => m.r);
    if (fmt === 'md1') {
      const m = played[0];
      return { fmt, maps, us: m ? m.us : null, them: m ? m.them : null, r: m ? m.r : null };
    }
    const w = played.filter(m => m.r === 'v').length;
    const l = played.filter(m => m.r === 'd').length;
    const need = fmt === 'md5' ? 3 : 2;
    return { fmt, maps, us: played.length ? w : null, them: played.length ? l : null, r: w >= need ? 'v' : l >= need ? 'd' : null };
  };

  // Próximo jogo ainda sem resultado, de hoje em diante.
  const nextMatch = t => (t.matches || [])
    .filter(x => x.date >= today() && !series(x).r)
    .sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`))[0];

  const header = () => {
    // Endereços sem .html (o GitHub Pages abre /tatico como tatico.html); os antigos com .html seguem valendo.
    const here = (location.pathname.split('/').pop() || '').replace(/\.html$/, '') || 'index';
    const el = document.getElementById('top');
    el.className = 'top';
    el.innerHTML = `<div class="wrap">
      <a class="logo" href="./"><img src="assets/tft.webp" alt="" width="44" height="44">TFT</a>
      <button class="burger" type="button" aria-expanded="false" aria-controls="menu" aria-label="Abrir menu"><span></span><span></span><span></span></button>
      <nav class="menu" id="menu" aria-label="Seções">${PAGES.map(([href, label]) =>
        `<a href="${href}"${(href === './' ? 'index' : href) === here ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    </div>`;

    // No celular o menu fica atrás do botão de três linhas e abre na vertical.
    const btn = el.querySelector('.burger');
    const setOpen = open => {
      el.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    };
    btn.addEventListener('click', () => setOpen(!el.classList.contains('open')));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && el.classList.contains('open')) { setOpen(false); btn.focus(); } });
    document.addEventListener('click', e => { if (!el.contains(e.target)) setOpen(false); });
  };

  const fail = (el, err) => {
    console.error(err);
    el.innerHTML = `<p class="err">${esc(err.message)} Se você abriu o arquivo direto do computador, abra pelo endereço do site.</p>`;
  };

  // Lista de opções desenhada no padrão do site, por cima do <select> nativo.
  // O <select> continua no formulário (escondido) e recebe o valor e o evento "change";
  // o botão faz o papel de combobox, com teclado (setas, Home/End, Enter, Espaço, Esc).
  let openSel = null;
  let selSeq = 0;
  const closeSel = (focus = false) => {
    if (!openSel) return;
    const w = openSel;
    openSel = null;
    w.classList.remove('open');
    const b = w.querySelector('.sel-btn');
    b.setAttribute('aria-expanded', 'false');
    b.removeAttribute('aria-activedescendant');
    if (focus) b.focus();
  };
  document.addEventListener('click', e => { if (openSel && !openSel.contains(e.target)) closeSel(); });

  const enhanceSelects = (root = document) => root.querySelectorAll('select:not([data-sel])').forEach(sel => {
    sel.dataset.sel = '1';
    const id = `sel${++selSeq}`;
    const wrap = document.createElement('div');
    wrap.className = 'sel';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sel-btn';
    btn.setAttribute('role', 'combobox');
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', id);
    const list = document.createElement('ul');
    list.className = 'sel-list';
    list.id = id;
    list.setAttribute('role', 'listbox');
    sel.parentNode.insertBefore(wrap, sel);
    // O botão vem antes do <select> para o <label> em volta apontar para ele.
    wrap.append(btn, list, sel);
    sel.hidden = true;
    sel.tabIndex = -1;

    let active = 0;
    const paint = () => { btn.innerHTML = `<span>${esc(sel.selectedOptions[0]?.text ?? '')}</span>`; };
    const build = () => {
      list.innerHTML = [...sel.options].map((o, i) =>
        `<li role="option" id="${id}-${i}" data-i="${i}" aria-selected="${o.selected}"${o.disabled ? ' aria-disabled="true"' : ''}>${esc(o.text)}</li>`).join('');
    };
    const setActive = (i, scroll = true) => {
      const items = list.children;
      if (!items.length) return;
      active = Math.max(0, Math.min(items.length - 1, i));
      [...items].forEach((li, k) => li.classList.toggle('active', k === active));
      btn.setAttribute('aria-activedescendant', items[active].id);
      if (scroll) items[active].scrollIntoView({ block: 'nearest' });
    };
    const open = () => {
      closeSel();
      build();
      wrap.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      openSel = wrap;
      setActive(Math.max(0, sel.selectedIndex));
    };
    const choose = i => {
      if (!sel.options[i] || sel.options[i].disabled) return;
      if (sel.selectedIndex !== i) {
        sel.selectedIndex = i;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
      paint();
      closeSel(true);
    };

    btn.addEventListener('click', () => (wrap.classList.contains('open') ? closeSel() : open()));
    list.addEventListener('click', e => { const li = e.target.closest('li'); if (li) choose(+li.dataset.i); });
    list.addEventListener('mousemove', e => { const li = e.target.closest('li'); if (li && +li.dataset.i !== active) setActive(+li.dataset.i, false); });
    btn.addEventListener('keydown', e => {
      const isOpen = wrap.classList.contains('open');
      const n = sel.options.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!isOpen) open(); else setActive(active + (e.key === 'ArrowDown' ? 1 : -1));
      } else if ((e.key === 'Home' || e.key === 'End') && isOpen) {
        e.preventDefault();
        setActive(e.key === 'Home' ? 0 : n - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (isOpen) choose(active); else open();
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeSel(true);
      } else if (e.key === 'Tab' && isOpen) {
        closeSel();
      }
    });
    sel.addEventListener('change', paint);
    paint();
  });

  return { MAP_STATUS, mapTag, mapCard, poolFirst, inRotation, byName, TOURNAMENT_STATUS, byOrder, esc, safeUrl, load, readCollection, badge, dot, fmtDate, period, today, nextMatch, result, series, FORMAT_LABEL, header, fail, enhanceSelects };
})();
