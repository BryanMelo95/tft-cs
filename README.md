# TFT — Tá Faltando Treino

Site do time: campeonatos, elenco e posicionamento por mapa.

O site não tem login para quem visita. Só o admin (DON-) publica, pela página **Admin** (`admin.html`, fora do menu), entrando com o Google. Lá ele cadastra campeonatos, lança os jogos (MD1/MD3, placar de cada mapa, link da sala, pontos positivos e a melhorar) e edita o elenco. Salvou, aparece no site na hora.

Elenco e campeonatos ficam no banco (Firebase). Os arquivos da pasta `data/` ficam como reserva: o site só usa os arquivos se o banco estiver vazio ou fora do ar. O veto e as posições dos mapas ainda são editados pelo arquivo `data/maps.json`.

## Importar uma demo

Em **Demos**, clique em **Importar demo** e escolha o arquivo `.dem` (ou `.dem.gz`). Antes, deixe aberto o **`Abrir importador de demos.bat`** (na pasta do projeto). Também dá para arrastar o `.dem` em cima de **`Importar demo.bat`**.

Não precisa preencher nada: o TFT é reconhecido pelos perfis da Steam do elenco, a data vem do arquivo, o campeonato é o cadastrado naquela data e o adversário vem do jogo cadastrado nesse dia (ou do nome do time gravado na demo). Em cerca de um minuto a partida aparece em **Demos** no site.


Precisa do Python do projeto cs2coach (`D:\Desenvolvimento\cs2coach\.venv`), que já tem o leitor de demos instalado.

## Editar pelos arquivos

Abra o arquivo certo aqui no GitHub (dá para fazer pelo celular, no ícone de lápis) e salve com **Commit changes**. O site se atualiza sozinho em cerca de um minuto.

| Quero mudar…                         | Arquivo                  |
|--------------------------------------|--------------------------|
| Campeonato, link do hub, resultados  | `data/tournaments.json`  |
| Players e links de perfil            | `data/team.json`         |
| Posições de CT/TR e veto dos mapas   | `data/maps.json`         |

Atenção à vírgula: entre um item e outro tem vírgula, depois do último não tem. Se o JSON quebrar, a página mostra um aviso de erro; é só desfazer a última edição.

## Cadastrar um campeonato

Em `data/tournaments.json`, adicione um bloco na lista:

```json
{
  "id": "nome-curto-sem-espaco",
  "name": "Nome do campeonato",
  "date": "2026-12-20",
  "status": "agendado",
  "hub": "https://link-do-hub",
  "lineup": ["don", "paradise", "ferked", "zoio", "elvis"],
  "notes": "",
  "matches": []
}
```

`status` pode ser `agendado`, `em andamento` ou `encerrado`. A página inicial mostra o primeiro que não está encerrado.

## Registrar um resultado

Dentro de `matches` do campeonato:

```json
{ "date": "2026-12-15", "time": "20:00", "opponent": "Nome do adversário", "format": "md3",
  "maps": [ {"map": "anubis", "us": 13, "them": 9}, {"map": "cache", "us": 10, "them": 13}, {"map": "dust2", "us": 13, "them": 7} ],
  "link": "https://link-da-partida", "notes": "O que rolou", "good": "Pontos positivos", "bad": "O que melhorar" }
```

`format` é `md1`, `md3` ou `md5`. Em `maps` vai um item por mapa jogado, com o placar de rounds (`us` = TFT, `them` = adversário). Em MD1 o placar do jogo é o do mapa; em MD3/MD5 é de mapas ganhos, e a série só tem resultado quando alguém fecha. Jogo ainda não jogado fica com `"maps": []` e aparece como "a jogar"; a página inicial mostra o próximo. `map` usa o id do mapa: `anubis`, `cache`, `dust2`, `inferno`, `ancient`, `nuke`, `mirage`. `link` é a sala da partida (FACEIT), com KD e estatísticas. `notes`, `good` e `bad` são opcionais e aparecem embaixo do jogo.

O campeonato pode ter `"end"` (data final) e `"organizer"` (organização).

## Links de perfil

Em `data/team.json`, em `links` de cada player, preencha `faceit` e `steam` com o endereço completo (começando com `https://`). Campo vazio aparece como "a preencher".

A foto de cada um fica em `assets/avatars/<id>.jpg` (tirada do perfil da Steam) e é indicada em `"avatar"`. Sem foto, aparece a inicial na cor do player.

## Posições

Em `data/maps.json`, cada posição é uma linha:

```json
{"p": "elvis", "x": 73, "y": 27, "pos": "A"}
```

`p` é o id do player, `x` e `y` são a posição no radar em porcentagem (0 = esquerda/topo, 100 = direita/baixo) e `pos` é o texto que aparece. Acrescente `"rotacao": true` para o anel de rotação. `status` do mapa: `pick`, `open`, `ban` ou `insta`.

## Rodar no computador

Os dados são carregados pelo navegador, então abrir o `index.html` direto do disco não funciona. Na pasta do projeto:

```bash
python3 -m http.server 8000
```

e abra `http://localhost:8000`.
