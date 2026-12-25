import { Menu } from '@base-ui/react/menu';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { logout } from '@/api/organization';
import { session } from '@/api/session';
import { fullName } from '@/lib/format';
import { ChevronDown } from '@/ui/icons';
import type { Workspace } from './workspace';

const ITEM = 'block rounded-lg px-3 py-2.5 outline-none data-highlighted:bg-white/15';

export function AccountMenu({ workspace: { organization, user } }: { workspace: Workspace }) {
  const client = useQueryClient();

  const signOut = async () => {
    const tokens = session.get();
    if (tokens) await logout(tokens.refreshToken).catch(() => undefined);
    session.set(null);
    client.clear();
  };

  return (
    <Menu.Root>
      <Menu.Trigger className="ml-auto flex min-h-11 items-center gap-1.5 text-muted hover:text-ink">
        {organization.name}
        <ChevronDown />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="z-10 outline-none">
          <Menu.Popup className="w-64 animate-pop rounded-xl bg-pine p-1.5 text-white shadow-xl outline-none">
            <p className="px-3 pt-2 pb-3 text-white/75">Signed in as {fullName(user)}</p>
            <Menu.Item
              className={ITEM}
              render={
                <Link to="/book/$slug" params={{ slug: organization.slug }} target="_blank" />
              }
            >
              See your booking page
            </Menu.Item>
            <Menu.Item className={`${ITEM} cursor-pointer`} onClick={signOut}>
              Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
