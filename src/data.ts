// Dados do jogo: ângulos, cores, sobrancelhas, frases e Coragômetro.

export const ANGLES = [
  { id: "frente", label: "Frente", icon: "🙂", tip: "Olhe para a câmera, rosto reto" },
  { id: "34esq", label: "3/4 esq.", icon: "↖️", tip: "Vire o rosto um pouco para a esquerda" },
  { id: "perfilesq", label: "Perfil esq.", icon: "👈", tip: "Perfil completo, nariz apontando para a esquerda" },
  { id: "nuca", label: "Nuca", icon: "🔙", tip: "De costas: alguém tira a foto da sua nuca" },
  { id: "perfildir", label: "Perfil dir.", icon: "👉", tip: "Perfil completo, nariz apontando para a direita" },
  { id: "topo", label: "Topo", icon: "⬆️", tip: "Foto de cima da cabeça (pede ajuda!)" },
  { id: "cima", label: "Olhando p/ cima", icon: "🙄", tip: "Queixo para cima, olhando para o teto" },
  { id: "34dir", label: "3/4 dir.", icon: "↗️", tip: "Vire o rosto um pouco para a direita" },
  { id: "bonus", label: "Bônus", icon: "⭐", tip: "Qualquer ângulo: capriche na pose" },
] as const;

/** ordem do giro horizontal (índices de ANGLES) */
export const SPIN_ORDER = [0, 1, 2, 3, 4, 7];
export const TILT_UP = 6;
export const TILT_TOP = 5;
export const MIN_PHOTOS = 5;

export interface HairColor {
  id: string;
  name: string;
  swatch: string;
  /** matiz (0-360), saturação (0-1) e faixa de luminosidade alvo */
  h: number;
  s: number;
  lMin: number;
  lMax: number;
  courage: number;
  /** descrição para o Modo Caprichado (Gemini) */
  prompt: string;
  /** é a opção de "amarelar" (mantém o original) */
  original?: boolean;
}

export const COLORS: HairColor[] = [
  { id: "plat", name: "Platinado Gelo Ártico", swatch: "#eef3f8", h: 212, s: 0.12, lMin: 0.62, lMax: 0.97, courage: 92, prompt: "icy platinum white blonde" },
  { id: "gold", name: "Loiro Pivete de Praia", swatch: "#f2d27a", h: 43, s: 0.55, lMin: 0.44, lMax: 0.86, courage: 72, prompt: "warm golden beach blonde" },
  { id: "pink", name: "Rosa Chiclete", swatch: "#ff6fb5", h: 330, s: 0.85, lMin: 0.5, lMax: 0.86, courage: 99, prompt: "bubblegum pink" },
  { id: "blue", name: "Azul Smurf de Formatura", swatch: "#4f9bff", h: 215, s: 0.85, lMin: 0.36, lMax: 0.78, courage: 100, prompt: "vivid electric blue" },
  { id: "green", name: "Verde Marciano", swatch: "#4fe070", h: 130, s: 0.72, lMin: 0.38, lMax: 0.76, courage: 100, prompt: "bright alien green" },
  { id: "red", name: "Ruivo Viking", swatch: "#d9622b", h: 18, s: 0.75, lMin: 0.3, lMax: 0.64, courage: 84, prompt: "copper ginger red" },
  { id: "lilac", name: "Lilás Vovó Rockeira", swatch: "#b9a0ff", h: 262, s: 0.6, lMin: 0.55, lMax: 0.88, courage: 97, prompt: "pastel lilac lavender" },
  { id: "gray", name: "Grisalho Galã de Novela", swatch: "#8a8a8a", h: 0, s: 0, lMin: 0, lMax: 1, courage: 4, prompt: "", original: true },
];

export type BrowId = "orig" | "plat" | "tatu" | "fina" | "mono" | "fant";
export const BROWS: { id: BrowId; name: string; bonus: number; prompt: string }[] = [
  { id: "orig", name: "Original de fábrica", bonus: 0, prompt: "" },
  { id: "plat", name: "Platinada combinando", bonus: 18, prompt: "eyebrows bleached to match the hair color" },
  { id: "tatu", name: "Taturana Raiz", bonus: 8, prompt: "very thick bushy eyebrows" },
  { id: "fina", name: "Fina Anos 90", bonus: 15, prompt: "very thin plucked 90s style eyebrows" },
  { id: "mono", name: "Monocelha Unida Jamais Será Vencida", bonus: 25, prompt: "a thick unibrow joining both eyebrows" },
  { id: "fant", name: "Fantasma (sumiu)", bonus: 30, prompt: "no eyebrows at all, completely shaved eyebrows" },
];

export const PHRASES: [number, string][] = [
  [0, "🐔 Nível: amarelou com sucesso. A galinha mandou abraço."],
  [20, "😐 Nível: 'só umas luzes discretas, mãe'."],
  [50, "😎 Nível: o barbeiro pediu pra confirmar 2×."],
  [75, "😱 Nível: a tia vai ligar preocupada."],
  [90, "☢️ Nível: almoço de domingo NUNCA mais será o mesmo."],
  [100, "👑 Nível: lenda da família. Vai virar figurinha no grupo."],
];

export const LOADING = [
  "Comprando água oxigenada…",
  "Descolorindo com carinho…",
  "Chamando o cabeleireiro da novela…",
  "Avisando a vó pra não se assustar…",
  "Passando matizador roxo…",
  "Tirando a touca térmica…",
];

export function courage(color: HairColor, intensity: number, browBonus: number): number {
  if (color.original) return Math.min(100, Math.round(color.courage + browBonus * 0.5));
  const v = color.courage * (0.7 + intensity * 0.3) + browBonus;
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function phrase(score: number): string {
  let out = PHRASES[0][1];
  for (const [min, p] of PHRASES) if (score >= min) out = p;
  return out;
}

export function colorById(id: string): HairColor {
  return COLORS.find((c) => c.id === id) ?? COLORS[0];
}
