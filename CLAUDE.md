# TFT — contexto do projeto

Site estático do time de CS2 TFT (Tá Faltando Treino): campeonatos, elenco e posicionamento por mapa. Publicado no GitHub Pages (https://bryanmelo95.github.io/tft-cs/). **O site público não tem login.** Só o capitão publica, pela página `admin.html` (fora do menu), com o Google dele (decisão do capitão, 15/12/2026).

## Como funciona
- HTML + CSS + JS puro, sem build e sem dependências. Fontes do Google Fonts; SDK do Firebase pelo CDN só na página Admin.
- **Banco: Firebase, projeto `tft-cs`** (conta Google pessoal do capitão, plano Spark grátis). Firestore em `southamerica-east1`; login com Google; domínio `bryanmelo95.github.io` autorizado.
  - Coleções: `players` (id = id do player), `tournaments` (jogos dentro do documento, em `matches`, cada um com `id`), `maps` (um documento por mapa: name, status, order, tags de spawn, ct/tr [{p, x, y, pos, rotacao}], note_ct/note_tr; e o documento `_veto` com as observações pick/open/ban), `admins/{uid}` (quem pode gravar).
  - `firestore.rules`: leitura pública; escrita só de quem tem `admins/{uid}`. Esse documento é criado só pelo console — nenhum cliente consegue se promover. Mudou o arquivo, publique no console (Firestore → Regras); os dois têm de ficar iguais.
  - Admin único: o capitão. Não criar outros admins nem escrita para os players sem ele pedir.
- Páginas públicas leem `players`, `tournaments` e `maps` pela API REST do Firestore (`TFT.load`, sem SDK, timeout de 6 s). Banco vazio ou fora do ar → `data/*.json`, que ficam como reserva e carga inicial.
- Classificação do mapa (`TFT.MAP_STATUS`, escolhida no Admin): open "Em aberto", pick "Jogamos bem", meh "Jogamos mais ou menos", ban "Somos uma bosta", insta "Insta-ban" (nomes do capitão, de propósito).
- Admin, aba Posicionamento: "Importar mapas" (só com `maps` vazio) e editor por mapa — classificação, lado CT/TR, players arrastáveis no radar, quem joga no mapa, texto da posição, rotação, observação do lado e observações do veto. Rascunho por mapa até salvar.
- Posicionamento (página): sem título; coluna esquerda só com o nome dos mapas (sem grupos nem etiquetas) e, por último, "Resumo das posições"; a classificação aparece ao lado do nome do mapa aberto. Sem o texto "· rotação" (planilha só com players que têm posição; `#resumo`). Radar no centro, players à direita. Endereço `#<mapa>-<ct|tr>`.
- `admin.html`: login Google; confere `admins/{uid}`; cadastra campeonato, jogos (formato MD1/MD3/MD5, placar por mapa, link, notas, positivos, a melhorar; gravação em transação) e elenco. "Importar" copia os JSON para o banco e só aparece com o banco vazio. Exclusão em dois toques, sem `confirm()`.
- Depois da importação, o banco é a fonte; os JSON ficam desatualizados como reserva. Se o capitão pedir cadastro pelo chat, gravar no banco (pela página Admin no navegador dele), não só no JSON.
- Dados:
  - player: id, nome exibido, função, cor, status titular/reserva/coach, avatar, `order`, links FACEIT/Steam. Gamers Club saiu por decisão do capitão.
  - `data/maps.json`: veto (status pick/open/ban/insta por mapa) e posições de CT e TR no radar.
  - campeonato: início, fim, organização, hub, line, notas e partidas. Partida: data, horário, adversário, `format` (md1/md3/md5), `maps` [{map, us, them}] com placar de rounds por mapa, `link` da sala, `notes`, `good` (pontos positivos), `bad` (a melhorar). `TFT.series(x)` calcula placar e resultado da série (aceita o formato antigo map/us/them).
- `tatico.html` (Mapa tático): abre direto na lousa, ocupando a janela, sem título nem texto (pedido do capitão). Canvas por mapa e lado, com os players do posicionamento (banco; foto, bolinha pequena). Se o posicionamento mudar no Admin, as peças voltam para as posições novas e os desenhos ficam (`basis` no estado salvo). Sem adversários (o capitão pediu para tirar). A caneta desenha por cima dos players; **Ctrl + arrastar** (ou a ferramenta Mover) move peça. Atalhos: V mover, D desenhar, S seta, E apagar, 1 smoke, 2 flash, 3 molotov, 4 HE, Backspace apaga o último desenho, Ctrl+Z desfazer, F tela cheia. Caneta branca por padrão; limpar, restaurar posições, baixar PNG. Salvo só no `localStorage` do navegador (`tft-tatico:<mapa>:<lado>`), não no banco. Abre direto por `tatico.html#<mapa>-<ct|tr>` (o Posicionamento tem o atalho).
- Admin em abas (Campeonatos, Jogos, Elenco, Posicionamento; `#aba` no endereço). `TFT.enhanceSelects(root)` troca o `<select>` nativo por lista desenhada (combobox com teclado); chame depois de renderizar. Escolha curta = botões lado a lado (`seg`), line = chips com foto.
- **Demos** (`demos.html`): sem título; lista de partidas e, ao clicar em "Ver demo", replay ocupando o navegador todo (esquerda: resumo do round, vivos e eventos; centro: mapa; direita: jogadores com K/D/A, clique mostra a ficha e destaca no mapa; "Placar da partida" com K, D, A, +/−, K/D, ADR, HS%, KAST, 1ª kill/morte, assist. flash, cegou, utilitárias, 3K–5K). Replay 2D por round (movimento interpolado a cada 0,5 s, rastro, mortes com X, granadas no tempo, C4, lista de eventos clicável, velocidade 0,5–4×, tela cheia; atalhos espaço, ←/→ 5 s, ↑/↓ round, F). Lista com busca (adversário, campeonato, mapa, data em vários formatos) e filtros de mapa e campeonato. Dados estáticos em `data/demos/index.json` + `data/demos/<id>/match.json` (estatísticas por jogador e por round; `hasBlind` diz se a demo tem o evento de cegar) + `rNN.json`.
  - Importar: `ferramentas/importar_demo.py <demo.dem> [--adversario] [--data] [--campeonato] [--time] [--lado-inicial CT|TR]`, rodando com o Python do cs2coach (`D:/Desenvolvimento/cs2coach/.venv/Scripts/python -I`, que tem o `demoparser2`). Ou arrastar a `.dem` em `Importar demo.bat`, que pergunta adversário/data, importa e publica (git push).
  - O time do TFT é reconhecido pelo SteamID dos perfis Steam do elenco (banco, com `team.json` de reserva; vanity resolvida pelo XML público e guardada em `ferramentas/steamids.json`). Demo de outro time: `--time "Nome"` e `--lado-inicial`.
  - Coordenadas: radar oficial 0..1000 com `ferramentas/overviews.json` (pos_x, pos_y, scale do cs2coach). Radares no site: os 7 do veto + overpass, train, vertigo. Mapas de dois andares (nuke, train, vertigo) mostram tudo no radar de cima.
  - Não publicar demo de teste (as profissionais em `D:\SteamLibrary\...\csgo\*.dem` servem só para testar local).
- Cabeçalho fixo no topo (`position:sticky`, altura em `--head`); o que gruda abaixo dele usa `top:var(--head)`.
- Início: só Campeonato atual e Line (atalhos removidos a pedido).
- Container `.wrap` até 1560px. Cards do elenco com altura igual.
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
