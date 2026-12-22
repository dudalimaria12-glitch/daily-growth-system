import {
  Bird,
  BookOpen,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  Clapperboard,
  Compass,
  HeartPulse,
  House,
  Palmtree,
  PiggyBank,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { customEmoji } from "@/lib/areas";

/** Ícone e cor de cada área padrão. */
const AREAS: Record<string, { icon: LucideIcon; color: string }> = {
  carreira: { icon: Stethoscope, color: "#00665c" },
  estudos: { icon: BookOpen, color: "#2b5797" },
  daily: { icon: Clapperboard, color: "#a83260" },
  glow: { icon: Sparkles, color: "#96409a" },
  agencia: { icon: BriefcaseBusiness, color: "#5b4b9e" },
  financas_pessoais: { icon: PiggyBank, color: "#28713b" },
  financas_negocios: { icon: ChartNoAxesCombined, color: "#066a78" },
  saude: { icon: HeartPulse, color: "#a92c0f" },
  fe: { icon: Bird, color: "#4a6572" },
  casa: { icon: House, color: "#8a4b14" },
  lazer: { icon: Palmtree, color: "#7d5a00" },
};

/** Selo da área: ícone branco na cor dela, ou o emoji que ela escolheu em "Editar área". */
export function AreaIcon({ template, icon, small = false }: { template: string | null; icon: string | null; small?: boolean }) {
  const custom = customEmoji(template, icon);
  const area = template ? AREAS[template] : undefined;
  const Icon = area?.icon ?? Compass;
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center ${small ? "size-8 rounded-lg text-base" : "size-11 rounded-xl text-xl"} ${custom ? "bg-brand-soft" : "text-white"}`}
      style={custom ? undefined : { backgroundColor: area?.color ?? "#00665c" }}
    >
      {custom ?? <Icon size={small ? 17 : 21} strokeWidth={1.9} />}
    </span>
  );
}
