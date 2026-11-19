/** @jest-environment node */
// Guard against a future admin route shipped without the server-side admin check: the app's
// `AdminOnly` only hides screens, the API is what actually refuses non-admins.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync(join(__dirname, '..', 'index.ts'), 'utf8');

describe('admin routes', () => {
  const routes = [...source.matchAll(/app\.(get|post|put|delete|patch)\(\s*'(\/admin[^']*)'\s*,([^\n]*)/g)].map((m) => ({
    method: m[1],
    path: m[2],
    rest: m[3] ?? '',
  }));

  it('finds the admin routes', () => {
    expect(routes.length).toBeGreaterThanOrEqual(10);
  });

  it('every /admin route needs a signed-in caller', () => {
    expect(source).toContain("app.use('/admin/*', signedIn);");
  });

  it('every /admin route except the "am I admin?" probe checks the admin rule', () => {
    const unchecked = routes.filter((r) => r.path !== '/admin/me' && !r.rest.trimStart().startsWith('adminOnly'));
    expect(unchecked).toEqual([]);
  });
});
