import fs from 'fs';
import path from 'path';

// The CSP lives in two places (nginx for Docker, vercel.json for Vercel). They may only differ in connect-src.
const csp = (text) => text.match(/Content-Security-Policy"?[^"]*"([^"]+)"/)[1].replace(/connect-src [^;]+/, 'connect-src X');
const root = path.join(__dirname, '..');

test('nginx and vercel.json send the same CSP apart from the API host', () => {
  const nginx = fs.readFileSync(path.join(root, 'security-headers.conf'), 'utf8');
  const vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');
  const vercelCsp = JSON.parse(vercel).headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
  expect(vercelCsp.replace(/connect-src [^;]+/, 'connect-src X')).toBe(csp(nginx));
  expect(vercelCsp).toContain('__API_BASE_URL__');
});
