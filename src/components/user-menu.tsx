import { LogOut } from "lucide-react";
import type { CurrentUser } from "@/lib/auth";

export function UserMenu({ user }: { user: CurrentUser }) {
  return (
    <div className="flex items-center gap-3">
      {user.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={user.avatarUrl}
          alt=""
          width={32}
          height={32}
          referrerPolicy="no-referrer"
          className="size-8 rounded-full"
        />
      ) : (
        <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-sm font-medium text-brand">
          {user.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.name}</p>
        {user.email && <p className="truncate text-xs text-muted">{user.email}</p>}
      </div>
      <form action="/auth/sair" method="post">
        <button
          type="submit"
          aria-label="Sair"
          title="Sair"
          className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
        >
          <LogOut aria-hidden size={16} />
        </button>
      </form>
    </div>
  );
}
