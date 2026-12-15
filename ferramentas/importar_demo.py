"""Importa uma demo de CS2 (.dem) para o replay 2D do site do TFT.

Uso (com o Python do cs2coach, que já tem o demoparser2 instalado):
  D:/Desenvolvimento/cs2coach/.venv/Scripts/python ferramentas/importar_demo.py <demo.dem>
      [--adversario X] [--data AAAA-MM-DD] [--campeonato X] [--time X] [--lado-inicial CT|TR]  (todos opcionais)

Gera public/data/demos/<id>/rNN.json (um arquivo por round) e atualiza public/data/demos/index.json.
Posições a cada 0,5 s, convertidas para o radar oficial (0..1000), como no cs2coach.

O time do TFT é reconhecido pelo SteamID dos perfis da Steam cadastrados no elenco (banco do site,
com data/team.json de reserva). Se nenhum jogador do elenco estiver na demo (demo de outro time),
informe --lado-inicial para dizer qual time conta como "nosso".
"""
import argparse, datetime, io, json, os, re, sys, unicodedata, urllib.request
from collections import defaultdict

from demoparser2 import DemoParser

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS = os.path.join(ROOT, "ferramentas")
OUT = os.path.join(ROOT, "public", "data", "demos")
TICK = 64
STEP = 32  # 0,5 s
FIRESTORE = "https://firestore.googleapis.com/v1/projects/tft-cs/databases/(default)/documents/players?pageSize=300&key=AIzaSyCxVPw2HdXgZ6tNOv9EEvyMhbkpSThgR3I"

ap = argparse.ArgumentParser()
ap.add_argument("demo")
ap.add_argument("--adversario", default="")
ap.add_argument("--data", default="")
ap.add_argument("--campeonato", default="", help='Nome do campeonato, para a busca em Demos (ex.: "Gold Cup Season 9")')
ap.add_argument("--lado-inicial", choices=["CT", "TR"], default=None)
ap.add_argument("--time", default="", help='Nome do time acompanhado (padrão "TFT"; use em demo de outro time)')
a = ap.parse_args()


def slug(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:40]


def log(*x):
    print(*x, flush=True)


# ---------------------------------------------------------------- elenco do site e SteamIDs
def site_players():
    try:
        with urllib.request.urlopen(FIRESTORE, timeout=15) as r:
            docs = json.load(r).get("documents", [])
        out = []
        for d in docs:
            f = d.get("fields", {})
            links = f.get("links", {}).get("mapValue", {}).get("fields", {})
            out.append({"id": d["name"].split("/")[-1], "name": f.get("name", {}).get("stringValue", ""),
                        "steam": links.get("steam", {}).get("stringValue", "")})
        if out:
            return out
    except Exception as e:
        log("Banco indisponível, usando data/team.json:", e)
    team = json.load(open(os.path.join(ROOT, "public", "data", "team.json"), encoding="utf-8"))
    return [{"id": p["id"], "name": p["name"], "steam": p.get("links", {}).get("steam", "")} for p in team["players"]]


def steam_ids(players):
    cache_path = os.path.join(TOOLS, "steamids.json")
    cache = json.load(open(cache_path, encoding="utf-8")) if os.path.exists(cache_path) else {}
    out = {}
    for p in players:
        url = p["steam"] or ""
        m = re.search(r"/profiles/(\d{17})", url)
        if m:
            out[m.group(1)] = p
            continue
        m = re.search(r"/id/([^/?#]+)", url)
        if not m:
            continue
        vanity = m.group(1)
        sid = cache.get(vanity)
        if not sid:
            try:
                with urllib.request.urlopen(f"https://steamcommunity.com/id/{vanity}/?xml=1", timeout=15) as r:
                    xm = re.search(r"<steamID64>(\d{17})</steamID64>", r.read().decode("utf-8", "ignore"))
                sid = xm.group(1) if xm else None
                if sid:
                    cache[vanity] = sid
            except Exception as e:
                log(f"Não consegui o SteamID de {vanity}:", e)
        if sid:
            out[sid] = p
    json.dump(cache, open(cache_path, "w", encoding="utf-8"), indent=1)
    return out


# ---------------------------------------------------------------- leitura da demo
log("Lendo a demo…")
p = DemoParser(a.demo)
header = p.parse_header()
map_id = (header.get("map_name") or "").replace("de_", "")
overviews = json.load(open(os.path.join(TOOLS, "overviews.json"), encoding="utf-8"))
if map_id not in overviews:
    sys.exit(f"Mapa {map_id!r} sem parâmetros de radar em ferramentas/overviews.json.")
ov = overviews[map_id]
K = 1000 / ov["size"]


def to_radar(x, y):
    return [round((float(x) - ov["pos_x"]) / ov["scale"] * K), round((ov["pos_y"] - float(y)) / ov["scale"] * K)]


info = p.parse_player_info()
names = {str(r.steamid): r["name"] for _, r in info.iterrows()}

fe = p.parse_event("round_freeze_end")
re_ = p.parse_event("round_end")
events = p.list_game_events()
ann = p.parse_event("round_announce_match_start") if "round_announce_match_start" in events else None
start_tick = int(ann["tick"].max()) if ann is not None and len(ann) else 0
freeze = sorted(int(t) for t in fe["tick"] if t >= start_tick)
rounds = []
for _, r in re_[re_["tick"] >= start_tick].sort_values("tick").iterrows():
    et = int(r.tick)
    st = max([f for f in freeze if f < et], default=None)
    if st is None or (rounds and st == rounds[-1]["start"]):
        continue
    rounds.append({"n": len(rounds) + 1, "start": st, "end": et, "winner": str(r.get("winner")), "reason": str(r.get("reason"))})
if not rounds:
    sys.exit("Não encontrei rounds nesta demo.")
log(f"Mapa {map_id}, {len(rounds)} rounds.")

side_ticks = [r["start"] + 1 for r in rounds]
tt = p.parse_ticks(["team_num"], ticks=side_ticks)
team_by_round = defaultdict(dict)
for _, r in tt.iterrows():
    team_by_round[side_ticks.index(int(r.tick)) + 1][str(r.steamid)] = int(r.team_num)


def rnd_of(tick):
    for r in rounds:
        if r["start"] <= tick <= r["end"] + TICK * 6:
            return r["n"]
    return None


def t_in(tick, rn):
    return round((tick - rounds[rn - 1]["start"]) / TICK, 1)


# ---------------------------------------------------------------- qual time é o TFT
roster = steam_ids(site_players())
first = team_by_round[1]
ours_present = [s for s in first if s in roster]
if ours_present:
    counts = defaultdict(int)
    for s in ours_present:
        counts[first[s]] += 1
    our_team_r1 = max(counts, key=counts.get)
    log("Jogadores do TFT na demo:", ", ".join(roster[s]["name"] for s in ours_present))
else:
    # Demo de outro time: acompanha o lado pedido ou, sem pedido, o time que começou de CT.
    our_team_r1 = 2 if a.lado_inicial == "TR" else 3
    log(f"Nenhum jogador do elenco na demo; acompanhando o time que começou {'TR' if our_team_r1 == 2 else 'CT'}.")

# o "nosso" time segue os mesmos jogadores; a cada round vê de que lado eles estão
our_sids = {s for s, t in first.items() if t == our_team_r1}

# Nome dos times gravado na demo (clan name), por número do time no 1º round.
clan = {}
try:
    tn = p.parse_ticks(["team_clan_name", "team_num"], ticks=[rounds[0]["start"] + 1])
    for _, r in tn.iterrows():
        name = str(r.get("team_clan_name") or "").strip()
        if name and name.lower() not in ("nan", "none"):
            clan.setdefault(int(r.team_num), name)
except Exception as e:  # noqa: BLE001
    log("Sem nome de time na demo:", e)
other_team_r1 = 2 if our_team_r1 == 3 else 3
other_sids = [s for s, t in first.items() if t == other_team_r1]


def our_num(rn):
    tb = team_by_round.get(rn, {})
    nums = [tb[s] for s in our_sids if s in tb]
    return max(set(nums), key=nums.count) if nums else None


def label(sid):
    return roster[sid]["name"] if sid in roster else names.get(sid, "?")


# ---------------------------------------------------------------- eventos
kills = defaultdict(list)
raw_kills = defaultdict(list)  # por round, com SteamIDs, para as estatísticas
d = p.parse_event("player_death", player=["X", "Y"])
for _, r in d.iterrows():
    rn = rnd_of(int(r.tick))
    if rn is None:
        continue
    v, at = str(r.get("user_steamid")), str(r.get("attacker_steamid"))
    asst = str(r.get("assister_steamid"))
    t = t_in(int(r.tick), rn)
    raw_kills[rn].append({"t": t, "v": v, "a": at, "as": asst, "fa": bool(r.get("assistedflash")), "hs": bool(r.get("headshot"))})
    kills[rn].append({"t": t, "victim": label(v), "attacker": label(at) if at in names else "",
                      "us": v in our_sids, "weapon": str(r.get("weapon") or ""), "hs": bool(r.get("headshot")),
                      **dict(zip(("x", "y"), to_radar(r.get("user_X") or 0, r.get("user_Y") or 0)))})

# dano por round (até 100 por vítima no round) e inimigos cegados
dmg = defaultdict(lambda: defaultdict(float))  # dmg[round][(atacante, vítima)]
if "player_hurt" in events:
    for _, r in p.parse_event("player_hurt").iterrows():
        rn = rnd_of(int(r.tick))
        a_, v_ = str(r.get("attacker_steamid")), str(r.get("user_steamid"))
        if rn is None or a_ == v_ or a_ not in names:
            continue
        if team_by_round[rn].get(a_) == team_by_round[rn].get(v_):
            continue
        dmg[rn][(a_, v_)] += float(r.get("dmg_health") or 0)
blinded = defaultdict(int)
if "player_blind" in events:
    for _, r in p.parse_event("player_blind").iterrows():
        rn = rnd_of(int(r.tick))
        a_, v_ = str(r.get("attacker_steamid")), str(r.get("user_steamid"))
        if rn and float(r.get("blind_duration") or 0) > 1.0 and team_by_round[rn].get(a_) != team_by_round[rn].get(v_):
            blinded[a_] += 1

nades = defaultdict(list)
for ev, typ in (("smokegrenade_detonate", "smoke"), ("flashbang_detonate", "flash"),
                ("hegrenade_detonate", "he"), ("inferno_startburn", "molotov")):
    if ev not in events:
        continue
    g = p.parse_event(ev)
    for _, r in g.iterrows():
        rn = rnd_of(int(r.tick))
        if rn is None:
            continue
        by = str(r.get("user_steamid"))
        nades[rn].append({"t": t_in(int(r.tick), rn), "type": typ, "by": label(by), "us": by in our_sids, "sid": by,
                          **dict(zip(("x", "y"), to_radar(r.get("x") or 0, r.get("y") or 0)))})

plants = {}
if "bomb_planted" in events:
    bp = p.parse_event("bomb_planted", player=["X", "Y"])
    for _, r in bp.iterrows():
        rn = rnd_of(int(r.tick))
        if rn is not None:
            plants[rn] = {"t": t_in(int(r.tick), rn), **dict(zip(("x", "y"), to_radar(r.get("user_X") or 0, r.get("user_Y") or 0)))}

log("Lendo as posições…")
samp = []
for r in rounds:
    samp += list(range(r["start"], r["end"] + 1, STEP))
pos = p.parse_ticks(["X", "Y", "is_alive"], ticks=samp)
pos = pos[pos["is_alive"] == True]
track = defaultdict(lambda: defaultdict(list))
for row in pos.itertuples():
    rn = rnd_of(int(row.tick))
    if rn is not None:
        track[rn][str(row.steamid)].append([t_in(int(row.tick), rn), *to_radar(row.X, row.Y)])

# ---------------------------------------------------------------- data, campeonato, adversário e nome do time
# Tudo é descoberto sozinho; os parâmetros só servem para corrigir quando precisar.
def fs_value(v):
    if "stringValue" in v: return v["stringValue"]
    if "integerValue" in v: return int(v["integerValue"])
    if "doubleValue" in v: return v["doubleValue"]
    if "booleanValue" in v: return v["booleanValue"]
    if "arrayValue" in v: return [fs_value(x) for x in v["arrayValue"].get("values", [])]
    if "mapValue" in v: return {k: fs_value(x) for k, x in v["mapValue"].get("fields", {}).items()}
    return None


def site_tournaments():
    url = FIRESTORE.replace("/players?", "/tournaments?")
    try:
        with urllib.request.urlopen(url, timeout=15) as r:
            return [{k: fs_value(x) for k, x in d.get("fields", {}).items()} for d in json.load(r).get("documents", [])]
    except Exception as e:  # noqa: BLE001
        log("Não consegui ler os campeonatos do site:", e)
        return []


date = a.data or datetime.date.fromtimestamp(os.path.getmtime(a.demo)).isoformat()
tour = next((t for t in site_tournaments() if t.get("date") and t["date"] <= date <= (t.get("end") or t["date"])), None)
scheduled = None
if tour and ours_present:
    same_day = [m for m in tour.get("matches", []) if m.get("date") == date]
    scheduled = next((m for m in same_day if not m.get("maps")), None) or (same_day[0] if same_day else None)
campeonato = a.campeonato or ((tour or {}).get("name", "") if ours_present else "")
first_enemy = names.get(other_sids[0], "") if other_sids else ""
opp = (a.adversario or (scheduled or {}).get("opponent") or clan.get(other_team_r1)
       or (f"Time de {first_enemy}" if first_enemy else "Adversário"))
team_name = a.time or ("TFT" if ours_present else clan.get(our_team_r1) or "Time acompanhado")
log(f"Data {date} · {team_name} × {opp}" + (f" · {campeonato}" if campeonato else ""))

# ---------------------------------------------------------------- arquivos
mid = f"{date}-{map_id}-{'' if ours_present else slug(team_name) + '-x-'}{slug(opp) or 'adversario'}"
folder = os.path.join(OUT, mid)
os.makedirs(folder, exist_ok=True)

REASON = {"t_killed": "TR eliminados", "ct_killed": "CT eliminados", "bomb_exploded": "Bomba explodiu",
          "bomb_defused": "Bomba desarmada", "target_saved": "Tempo esgotado", "time_ran_out": "Tempo esgotado",
          "t_surrender": "Rendição TR", "ct_surrender": "Rendição CT"}

us_score = them_score = 0
summary = []
for r in rounds:
    n = r["n"]
    num = our_num(n)
    side = "CT" if num == 3 else "TR"
    w = r["winner"]
    win_num = 2 if w in ("2", "T", "t", "TERRORIST") else 3 if w in ("3", "CT", "ct") else None
    won = win_num is not None and win_num == num
    tb = team_by_round.get(n, {})
    doc = {
        "match": mid, "map": map_id, "round": n, "side": side, "won": won,
        "reason": REASON.get(r["reason"], r["reason"]), "score": f"{us_score}-{them_score}",
        "end": round((r["end"] - r["start"]) / TICK, 1), "plant": plants.get(n),
        "players": [{"name": label(s), "pid": roster[s]["id"] if s in roster else None, "path": track[n].get(s, [])}
                    for s in sorted(tb, key=label) if s in our_sids],
        "enemies": [{"name": label(s), "path": track[n].get(s, [])}
                    for s in sorted(tb, key=label) if s not in our_sids and tb[s] in (2, 3)],
        "kills": sorted(kills[n], key=lambda k: k["t"]),
        "nades": [{k: v for k, v in x.items() if k != "sid"} for x in sorted(nades[n], key=lambda k: k["t"])],
        "coords": "radar",
    }
    json.dump(doc, open(os.path.join(folder, f"r{n:02}.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    if won:
        us_score += 1
    elif win_num is not None:
        them_score += 1
    summary.append({"n": n, "side": side, "won": won, "reason": doc["reason"]})

# ---------------------------------------------------------------- estatísticas da partida
everyone = [s for s in first if first[s] in (2, 3)]
stats = {s: {"name": label(s), "pid": roster[s]["id"] if s in roster else None, "us": s in our_sids,
             "k": 0, "d": 0, "a": 0, "fa": 0, "hs": 0, "dmg": 0.0, "kast": 0, "fk": 0, "fd": 0,
             "flashed": blinded.get(s, 0), "util": {"smoke": 0, "flash": 0, "he": 0, "molotov": 0},
             "mk": {"3": 0, "4": 0, "5": 0}, "per": []} for s in everyone}

for r in rounds:
    n = r["n"]
    rk = sorted(raw_kills[n], key=lambda x: x["t"])
    tb = team_by_round.get(n, {})
    rd = defaultdict(float)
    for (a_, v_), v in dmg[n].items():
        rd[a_] += min(v, 100)
    first_kill = next((x for x in rk if x["a"] in stats and tb.get(x["a"]) != tb.get(x["v"])), None)
    for s, st in stats.items():
        k = sum(1 for x in rk if x["a"] == s and x["v"] != s and tb.get(x["a"]) != tb.get(x["v"]))
        died = next((x for x in rk if x["v"] == s), None)
        a_ = sum(1 for x in rk if x["as"] == s and tb.get(s) != tb.get(x["v"]))
        # troca: quem matou foi morto por um colega em até 5 s
        traded = bool(died) and any(y["v"] == died["a"] and tb.get(y["a"]) == tb.get(s) and 0 <= y["t"] - died["t"] <= 5 for y in rk)
        st["k"] += k
        st["d"] += 1 if died else 0
        st["a"] += a_
        st["fa"] += sum(1 for x in rk if x["as"] == s and x["fa"])
        st["hs"] += sum(1 for x in rk if x["a"] == s and x["hs"] and tb.get(x["a"]) != tb.get(x["v"]))
        st["dmg"] += rd.get(s, 0)
        st["kast"] += 1 if (k or a_ or not died or traded) else 0
        if first_kill and first_kill["a"] == s:
            st["fk"] += 1
        if first_kill and first_kill["v"] == s:
            st["fd"] += 1
        if k >= 3:
            st["mk"][str(min(k, 5))] += 1
        st["per"].append({"n": n, "k": k, "d": 1 if died else 0, "a": a_, "dmg": round(rd.get(s, 0))})
    for x in nades[n]:
        if x["sid"] in stats:
            stats[x["sid"]]["util"][x["type"]] += 1

total = max(1, len(rounds))
players_out = []
for s, st in stats.items():
    st["adr"] = round(st["dmg"] / total, 1)
    st["kast"] = round(st["kast"] / total * 100)
    st["hsp"] = round(st["hs"] / st["k"] * 100) if st["k"] else 0
    st["dmg"] = round(st["dmg"])
    players_out.append(st)
players_out.sort(key=lambda x: (not x["us"], -x["k"], x["d"]))

json.dump({"id": mid, "map": map_id, "date": date, "team": team_name,
           "opponent": opp, "score": f"{us_score}-{them_score}", "rounds": summary, "players": players_out,
           "hasBlind": "player_blind" in events},
          open(os.path.join(folder, "match.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

index_path = os.path.join(OUT, "index.json")
index = json.load(open(index_path, encoding="utf-8")) if os.path.exists(index_path) else []
index = [x for x in index if x["id"] != mid]
index.append({"id": mid, "map": map_id, "date": date, "team": team_name, "opponent": opp, "tournament": campeonato,
              "score": f"{us_score}-{them_score}", "won": us_score > them_score,
              "startSide": summary[0]["side"], "rounds": summary, "file": os.path.basename(a.demo)})
index.sort(key=lambda x: x["date"], reverse=True)
json.dump(index, open(index_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

log(f"Pronto: {mid} · {team_name} {us_score} × {them_score} {opp} · {len(rounds)} rounds em public/data/demos/{mid}/")
