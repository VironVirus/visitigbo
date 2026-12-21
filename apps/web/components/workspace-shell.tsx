import Link from 'next/link';
import type { ReactNode } from 'react';

interface WorkspaceShellProps {
  title: string;
  navigationLabel: string;
  links: { href: string; label: string; disabled?: boolean }[];
  children: ReactNode;
}

export function WorkspaceShell({
  title,
  navigationLabel,
  links,
  children,
}: WorkspaceShellProps) {
  return (
    <div className="min-h-screen">
      <a className="sr-only focus:not-sr-only" href="#main-content">
        Skip to content
      </a>
      <header className="border-b border-border bg-surface px-4 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <Link className="font-bold" href="/">
            {process.env.APP_NAME ?? 'Travel Igbo'}
          </Link>
          <span className="text-sm text-muted-foreground">{title}</span>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[12rem_minmax(0,1fr)]">
        <nav
          aria-label={navigationLabel}
          className="flex flex-wrap gap-2 md:flex-col"
        >
          {links.map((link) =>
            link.disabled ? (
              <span
                aria-disabled="true"
                className="rounded-md border border-border px-3 py-2 text-sm text-muted-foreground"
                key={link.href}
              >
                {link.label}
              </span>
            ) : (
              <Link
                className="rounded-md border border-border bg-surface px-3 py-2 text-sm hover:bg-accent"
                href={link.href}
                key={link.href}
              >
                {link.label}
              </Link>
            ),
          )}
        </nav>
        <main
          id="main-content"
          className="min-w-0 rounded-md border border-border bg-surface p-4 sm:p-6"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
