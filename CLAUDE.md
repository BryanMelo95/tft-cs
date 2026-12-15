# TFT — contexto do projeto

Site estático do time de CS2 TFT (Tá Faltando Treino): campeonatos, elenco e posicionamento por mapa. Publicado no GitHub Pages (https://bryanmelo95.github.io/tft-cs/), **sem login e sem backend** (decisão do capitão, 15/12/2026).

## Como funciona
- HTML + CSS + JS puro, sem build e sem dependências. Fontes do Google Fonts.
- Todo o conteúdo vem de `data/*.json`, versionados no Git: é o "banco" do site. O capitão passa as informações no chat e o Claude cadastra no JSON, valida, faz commit e push. Mudança de conteúdo é edição de JSON, não de HTML.
- Não criar página de escrita pública nem login sem o capitão pedir: o site é público e escrita aberta deixaria qualquer um apagar dados. Existe um projeto Firebase `tft-cs` (conta pessoal do capitão, plano grátis, Firestore em São Paulo com regras fechadas e login Google ativo) criado e não usado; a tentativa com página Registrar está no histórico do Git (commit f4441a2) caso volte a ser pedida.
- Dados:
  - player: id, nome exibido, função, cor, status titular/reserva/coach, avatar, `order`, links FACEIT/Steam. Gamers Club saiu por decisão do capitão.
  - `data/maps.json`: veto (status pick/open/ban/insta por mapa) e posições de CT e TR no radar.
  - campeonato: início, fim, organização, hub, line, notas e partidas. Partida: data, horário, adversário, `format` (md1/md3/md5), `maps` [{map, us, them}] com placar de rounds por mapa, `link` da sala, `notes`, `good` (pontos positivos), `bad` (a melhorar). `TFT.series(x)` calcula placar e resultado da série (aceita o formato antigo map/us/them).
- Menu: no celular (≤700px) vira botão de três linhas com lista vertical (fecha com Esc ou clique fora). Barras de rolagem na cor da marca.
- Avatares em `assets/avatars/<id>.jpg`, baixados do XML público da Steam (`<perfil>/?xml=1`, campo `avatarFull`). `dot(p, true)` mostra a foto com borda na cor do player (usado em todas as páginas, radar incluído).
- Cor da marca `--brand: #fc6000`, tirada do laranja do escudo (`assets/tft.webp`).
- Início mostra só titulares na line e o próximo jogo do campeonato atual. Campeonatos tem busca, filtro por situação e paginação (5 por página).
- `assets/site.js` concentra o que é comum (topo/menu, carregar dados, escapar texto, badges, datas). Reaproveite antes de criar algo novo.
- `assets/radars/*.webp`: radares oficiais do CS2. Posições em `maps.json` são `x`/`y` em % da imagem.
- Para rodar local: `python -m http.server 8765` na raiz e abrir `http://localhost:8765` (abrir o HTML direto do disco não carrega os JSON).

## Regras do time (decididas com o capitão)
- No site aparecem só nicks: DON-, Paradiseg00d, Kant (FACEIT: FerKED), sbn-zoio, ElvisAplica; bmelo69 (reserva) e Souza1 (coach).
- Posicionamento mostra só a posição default de cada um, sem instruções do que fazer. Táticas/jogadas virão depois, separadas.
- `"rotacao": true` marca quem roda o mapa todo (anel tracejado no radar).
- Veto atual: pick Anubis e Cache; em aberto Dust2 e Inferno; ban Ancient e Nuke; Mirage insta-ban.

## Próximos passos combinados
- Registrar os resultados da Gold Cup Season 9 conforme o capitão passar (formato, mapas, placar por mapa, link, positivos e a melhorar).
- Depois: seção de táticas/jogadas por mapa.
