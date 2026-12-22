/**
 * Emoji que cada área recebeu no primeiro login. No visual atual eles viram
 * ícones (components/area-icon.tsx); só o emoji que ela mesma escolher aparece.
 */
const DEFAULT_EMOJI: Record<string, string> = {
  carreira: "🩺",
  estudos: "📚",
  daily: "📱",
  glow: "✨",
  agencia: "💼",
  financas_pessoais: "💰",
  financas_negocios: "📊",
  saude: "🌿",
  fe: "🕊️",
  casa: "🏡",
  lazer: "🌅",
};

const plain = (s: string) => s.replace(/\ufe0f/g, "");

/** O emoji da área, só quando não é o padrão. */
export function customEmoji(template: string | null, icon: string | null) {
  if (!icon) return null;
  const original = template ? DEFAULT_EMOJI[template] : undefined;
  return original && plain(original) === plain(icon) ? null : icon;
}
