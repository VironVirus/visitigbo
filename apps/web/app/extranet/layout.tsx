import type { ReactNode } from 'react';
import { WorkspaceShell } from '../../components/workspace-shell';

export default function ExtranetLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceShell
      title="Hotel extranet"
      navigationLabel="Hotel navigation"
      links={[
        { href: '/extranet', label: 'Overview' },
        { href: '/extranet/calendar', label: 'Calendar', disabled: true },
        { href: '/extranet/rooms', label: 'Rooms and rates', disabled: true },
        { href: '/extranet/profile', label: 'Hotel profile', disabled: true },
      ]}
    >
      {children}
    </WorkspaceShell>
  );
}
