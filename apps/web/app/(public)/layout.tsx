import Link from 'next/link';
import type { ReactNode } from 'react';

export default function PublicLayout({ children }: { children: ReactNode }) {
  const appName = process.env.APP_NAME ?? 'Travel Igbo';
  return (
    <div className="min-h-screen">
      <a className="sr-only focus:not-sr-only" href="#main-content">
        Skip to content
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link className="text-xl font-bold" href="/">
            {appName}
          </Link>
          <nav
            aria-label="Public navigation"
            className="flex flex-wrap gap-4 text-sm"
          >
            <Link href="/">Home</Link>
            <span aria-disabled="true" className="text-muted-foreground">
              List your hotel (coming soon)
            </span>
          </nav>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8">
        {children}
      </main>
      <footer className="mt-12 border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
        South East Nigeria hotel stays
      </footer>
    </div>
  );
}
