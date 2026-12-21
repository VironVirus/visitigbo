import type { ReactNode } from 'react';
import { WorkspaceShell } from '../../components/workspace-shell';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceShell
      title="Administration"
      navigationLabel="Admin navigation"
      links={[
        { href: '/admin', label: 'Overview' },
        { href: '/admin/hotels', label: 'Hotel approvals', disabled: true },
        { href: '/admin/bookings', label: 'Bookings', disabled: true },
        { href: '/admin/settings', label: 'Settings', disabled: true },
      ]}
    >
      {children}
    </WorkspaceShell>
  );
}
