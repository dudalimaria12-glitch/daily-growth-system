import { LogOut } from "lucide-react";
import type { CurrentUser } from "@/lib/auth";

export function UserMenu({ user, onSea = false }: { user: CurrentUser; onSea?: boolean }) {
  const muted = onSea ? "text-on-sea-muted" : "text-muted";
  return (
    <div className="flex items-center gap-3">
      {user.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.avatarUrl} alt="" width={36} height={36} referrerPolicy="no-referrer" className="size-9 rounded-full" />
      ) : (
        <span
          aria-hidden
          className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${onSea ? "bg-sea-2 text-on-sea" : "bg-brand-soft text-brand"}`}
        >
          {user.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{user.name}</p>
        {user.email && <p className={`truncate text-xs ${muted}`}>{user.email}</p>}
      </div>
      <form action="/auth/sair" method="post">
        <button
          type="submit"
          aria-label="Sair"
          title="Sair"
          className={`grid size-10 cursor-pointer place-items-center rounded-lg transition-colors ${muted} ${onSea ? "hover:bg-sea-2 hover:text-on-sea" : "hover:bg-surface-2 hover:text-fg"}`}
        >
          <LogOut aria-hidden size={17} />
        </button>
      </form>
    </div>
  );
}
