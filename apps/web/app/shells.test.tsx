import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import PublicLayout from './(public)/layout';
import HomePage from './(public)/page';
import ExtranetLayout from './extranet/layout';
import ExtranetPage from './extranet/page';
import AdminLayout from './admin/layout';
import AdminPage from './admin/page';

test('public, extranet and admin shells render with their own navigation', () => {
  const publicHtml = renderToStaticMarkup(
    <PublicLayout>
      <HomePage />
    </PublicLayout>,
  );
  const extranetHtml = renderToStaticMarkup(
    <ExtranetLayout>
      <ExtranetPage />
    </ExtranetLayout>,
  );
  const adminHtml = renderToStaticMarkup(
    <AdminLayout>
      <AdminPage />
    </AdminLayout>,
  );

  expect(publicHtml).toContain('Public navigation');
  expect(extranetHtml).toContain('Hotel navigation');
  expect(adminHtml).toContain('Admin navigation');
  expect(extranetHtml).toContain('aria-disabled="true"');
  expect(adminHtml).toContain('aria-disabled="true"');
  for (const html of [publicHtml, extranetHtml, adminHtml]) {
    expect(html).toContain('Skip to content');
    expect(html).toContain('id="main-content"');
  }
});
