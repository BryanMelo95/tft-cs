"""Extrai dos arquivos do CS2 instalado o que o site usa de cada mapa:
imagem do mapa (seleção de mapas do jogo), radar e coordenadas do radar.

Uso (com o Python do cs2coach, que tem vpk e Pillow):
  D:/Desenvolvimento/cs2coach/.venv/Scripts/python ferramentas/extrair_mapas.py [<pak01_dir.vpk>]

Grava assets/maps/<id>.webp (imagem 320x180), assets/radars/<id>.webp
(só se ainda não existir) e acrescenta o mapa em ferramentas/overviews.json.
Arte da Valve, extraída do jogo instalado.
"""
import io, json, os, re, sys

sys.path.insert(0, "D:/Desenvolvimento/cs2coach/parser")
import vpk  # noqa: E402
from PIL import Image  # noqa: E402
from extract_radars import read_vtex, read_overview  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAK = sys.argv[1] if len(sys.argv) > 1 else "D:/SteamLibrary/steamapps/common/Counter-Strike Global Offensive/game/csgo/pak01_dir.vpk"
MAPS = ["ancient", "anubis", "cache", "cbble", "dust2", "inferno", "mirage", "nuke", "overpass", "train", "vertigo"]

pak = vpk.open(PAK)
os.makedirs(os.path.join(ROOT, "public", "assets", "maps"), exist_ok=True)
ov_path = os.path.join(ROOT, "ferramentas", "overviews.json")
overviews = json.load(open(ov_path, encoding="utf-8"))


def read(name):
    try:
        return pak[name].read()
    except KeyError:
        return None


def image(data):
    # As imagens da seleção de mapas vêm com um PNG embutido; as demais são texturas comuns.
    i = data.find(b"\x89PNG")
    return Image.open(io.BytesIO(data[i:])) if i >= 0 else read_vtex(data)


for m in MAPS:
    key = f"de_{m}"
    done = []
    # imagem do mapa (seleção de mapas do jogo)
    data = read(f"panorama/images/map_icons/screenshots/1080p/{key}_png.vtex_c")
    if data:
        im = image(data).convert("RGB")
        im.thumbnail((320, 320))
        w, h = im.size
        th = round(w * 9 / 16)
        if h > th:
            top = (h - th) // 2
            im = im.crop((0, top, w, top + th))
        im.save(os.path.join(ROOT, "public", "assets", "maps", f"{m}.webp"), "WEBP", quality=80, method=6)
        done.append("imagem")
    # O ícone oficial (map_icon_<mapa>.vsvg_c, SVG em texto) existe, mas é pesado demais (até 240 KB);
    # o site usa só a imagem acima.
    # radar e coordenadas (só o que faltar)
    radar_out = os.path.join(ROOT, "public", "assets", "radars", f"{m}.webp")
    if not os.path.exists(radar_out):
        data = read(f"panorama/images/overheadmaps/{key}_radar_psd.vtex_c") or read(f"panorama/images/overheadmaps/{key}_radar_tga.vtex_c")
        if data:
            image(data).convert("RGBA").save(radar_out, "WEBP", quality=82, method=6)
            done.append("radar")
    if m not in overviews:
        txt = read(f"resource/overviews/{key}.txt")
        if txt:
            o = read_overview(txt.decode("utf-8", "ignore"))
            overviews[m] = {"pos_x": o["pos_x"], "pos_y": o["pos_y"], "scale": o["scale"], "size": 1024}
            done.append("coordenadas")
    print(m, ", ".join(done) or "nada novo")

json.dump(overviews, open(ov_path, "w", encoding="utf-8"), indent=1)
