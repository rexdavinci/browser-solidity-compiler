import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { getCompilerVersions } from '@agnostico/browser-solidity-compiler';
import App from './App';

jest.mock('@agnostico/browser-solidity-compiler', () => ({
  getCompilerVersions: jest.fn(),
  solidityCompiler: jest.fn(),
}));

test('renders the browser compiler workspace', async () => {
  (getCompilerVersions as jest.Mock).mockResolvedValue({
    releases: { '0.8.20': 'soljson-v0.8.20+commit.a1b79de6.js' },
    latestRelease: '0.8.20',
  });
  render(<App />);
  expect(
    screen.getByRole('heading', { name: /compile solidity/i })
  ).toBeInTheDocument();
  expect(
    (screen.getByLabelText(/solidity source code/i) as HTMLTextAreaElement).value
  ).toContain('contract Greeter');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /compile/i })).toBeEnabled()
  );
});
