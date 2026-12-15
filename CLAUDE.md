# TFT — contexto do projeto

Site estático do time de CS2 TFT (Tá Faltando Treino): campeonatos, elenco e posicionamento por mapa. Publicado no GitHub Pages, sem login e sem backend.

## Como funciona
- HTML + CSS + JS puro, sem build e sem dependências. Fontes do Google Fonts.
- Todo o conteúdo vem de `data/*.json`; as páginas só leem e renderizam. Mudança de conteúdo é edição de JSON, não de HTML.
  - `data/team.json`: players (id, nome exibido, função, cor, status, links FACEIT/Gamers Club/Steam).
  - `data/maps.json`: veto (status pick/open/ban/insta por mapa) e posições de CT e TR no radar.
  - `data/tournaments.json`: campeonatos, link do hub, line e partidas (resultado calculado pelo placar).
- `assets/site.js` concentra o que é comum (topo/menu, carregar JSON, escapar texto, badges, datas). Reaproveite antes de criar algo novo.
- `assets/radars/*.webp`: radares oficiais do CS2. Posições em `maps.json` são `x`/`y` em % da imagem.
- Para rodar local: `python3 -m http.server 8000` na raiz (abrir o HTML direto do disco não carrega os JSON).

## Regras do time (decididas com o capitão)
- No site aparecem só nicks: DON-, Paradiseg00d, Kant (FACEIT: FerKED), sbn-zoio, ElvisAplica. Kant é exibido como "Kant" para evitar confusão.
- Posicionamento mostra só a posição default de cada um, sem instruções do que fazer. Táticas/jogadas virão depois, separadas.
- `"rotacao": true` marca quem roda o mapa todo (anel tracejado no radar).
- Veto atual: pick Anubis e Cache; em aberto Dust2 e Inferno; ban Ancient e Nuke; Mirage insta-ban.

## Próximos passos combinados
- Preencher links de Gamers Club e Steam, e o hub da Golden Cup.
- Registrar resultados em `tournaments.json`.
- Depois: seção de táticas/jogadas por mapa.
