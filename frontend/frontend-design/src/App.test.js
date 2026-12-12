import { render, screen } from '@testing-library/react';
import App from './App';

// A visitor with no session: restoring it fails with 401 and the public pages still render.
beforeEach(() => {
  window.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
  global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve([]) }));
});

test('a signed-out visitor sees the public page with a sign-in link', async () => {
  render(<App />);
  expect(await screen.findByRole('link', { name: /sign in/i })).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/users/refresh'), expect.objectContaining({ method: 'POST' }));
});
