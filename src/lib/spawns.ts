// Centro da área de spawn (contorno verde do radar) de cada lado, em % da imagem do radar.
// Medido nos radares de public/assets/radars (15/12/2026). Mapas sem contorno verde no radar
// usam a posição da etiqueta CT/TR (`tags` do mapa), que fica perto do spawn.
// O terceiro valor "v" marca spawn estreito e comprido na vertical: a turma nasce em pé, não deitada.
type Spawn = [number, number] | [number, number, "v"];
export const SPAWNS: Record<string, { ct?: Spawn; tr?: Spawn }> = {
  anubis: { ct: [41.9, 22], tr: [47.1, 90.3] },
  cache: { ct: [9.5, 52.5], tr: [90, 57, "v"] },
  dust2: { ct: [61, 20.1], tr: [38.2, 89.5] },
  inferno: { ct: [89.5, 35, "v"], tr: [9.8, 66.4, "v"] },
  ancient: { ct: [50.1, 15.3], tr: [48.4, 86.5] },
  nuke: { ct: [81.7, 46.9], tr: [20.2, 55.3] },
  mirage: { ct: [31.1, 69.6, "v"], tr: [88.1, 36, "v"] },
  overpass: { tr: [63.7, 93.2] },
  vertigo: { ct: [55.9, 24] },
};
