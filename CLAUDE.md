# TFT — contexto do projeto

Site estático do time de CS2 TFT (Tá Faltando Treino): campeonatos, elenco e posicionamento por mapa. Publicado no GitHub Pages (https://bryanmelo95.github.io/tft-cs/), com banco no Firebase.

## Como funciona
- HTML + CSS + JS puro, sem build e sem dependências instaladas. Fontes do Google Fonts; SDK do Firebase pelo CDN (gstatic, versão fixa em `assets/firebase.js`).
- **Banco: Firebase, projeto `tft-cs`** (conta Google pessoal do capitão, plano Spark gratuito). Firestore em `southamerica-east1`; login com Google; domínio `bryanmelo95.github.io` autorizado.
  - Coleções: `players` (id = id do player), `tournaments` (partidas dentro do documento, em `matches`, cada uma com `id`), `members/{uid}` (quem escreve: `playerId`, `admin`), `requests/{uid}` (pedidos de acesso), `maps` (reservada para a edição de posicionamento).
  - `firestore.rules` é a cópia versionada das regras publicadas no console: leitura pública; escrita só de membros; player edita só `links` e `avatar` do próprio perfil; admin libera acessos. Mudou o arquivo, publique no console (Firestore → Regras) — os dois têm de ficar iguais.
  - A config em `assets/firebase.js` é pública por natureza; a proteção são as regras.
- `TFT.load('team' | 'tournaments')` lê do Firestore; com o banco vazio ou fora do ar (8 s), cai para `data/*.json`, que ficam como reserva e carga inicial. `maps` ainda vem só de `data/maps.json`.
- `registrar.html`: área do time (login Google). Sem cadastro → cria pedido em `requests`; admin libera em "Pedidos de acesso". Membros cadastram campeonato, lançam/editam jogos (transação na lista `matches`) e editam o próprio perfil. Admin: acessos, elenco e "Importar" (copia os JSON para o banco, só aparece com o banco vazio). Exclusão em dois toques, sem `confirm()`.
- Dados:
  - player: id, nome exibido, função, cor, status titular/reserva/coach, avatar, `order`, links FACEIT/Steam. Gamers Club saiu por decisão do capitão.
  - `data/maps.json`: veto (status pick/open/ban/insta por mapa) e posições de CT e TR no radar.
  - campeonato: início, fim, organização, hub, line, notas e partidas com data, horário, adversário, mapa, placar (`null` = a jogar), link e nota.
- Avatares em `assets/avatars/<id>.jpg`, baixados do XML público da Steam (`<perfil>/?xml=1`, campo `avatarFull`). `dot(p, true)` mostra a foto com borda na cor do player (usado em todas as páginas, radar incluído).
- Cor da marca `--brand: #fc6000`, tirada do laranja do escudo (`assets/tft.webp`).
- Início mostra só titulares na line e o próximo jogo do campeonato atual. Campeonatos tem busca, filtro por situação e paginação (5 por página).
- `assets/site.js` concentra o que é comum (topo/menu, carregar dados, escapar texto, badges, datas). Reaproveite antes de criar algo novo.
- `assets/radars/*.webp`: radares oficiais do CS2. Posições em `maps.json` são `x`/`y` em % da imagem.
- Para rodar local: `python -m http.server 8765` na raiz e abrir `http://localhost:8765` (o login do Firebase só aceita `localhost`, não `127.0.0.1`).

## Regras do time (decididas com o capitão)
- No site aparecem só nicks: DON-, Paradiseg00d, Kant (FACEIT: FerKED), sbn-zoio, ElvisAplica; bmelo69 (reserva) e Souza1 (coach).
- Posicionamento mostra só a posição default de cada um, sem instruções do que fazer. Táticas/jogadas virão depois, separadas.
- `"rotacao": true` marca quem roda o mapa todo (anel tracejado no radar).
- Veto atual: pick Anubis e Cache; em aberto Dust2 e Inferno; ban Ancient e Nuke; Mirage insta-ban.

## Próximos passos combinados
- Capitão entra em Registrar, vira admin (criar `members/{uid}` com `admin: true` no console) e importa os dados.
- Edição de posicionamento e veto pelo site (coleção `maps`).
- Depois: seção de táticas/jogadas por mapa.
