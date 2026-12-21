import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, test } from 'vitest';
import HomePage from './page';

const originalAppName = process.env.APP_NAME;

afterEach(() => {
  if (originalAppName === undefined) delete process.env.APP_NAME;
  else process.env.APP_NAME = originalAppName;
});

test('uses the configured working name', () => {
  process.env.APP_NAME = 'Pilot Name';
  expect(renderToStaticMarkup(<HomePage />)).toContain('<h1>Pilot Name</h1>');
});
