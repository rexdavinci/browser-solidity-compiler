import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  getCompilerVersions,
  solidityCompiler,
} from '@agnostico/browser-solidity-compiler';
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

test('loads multiple Solidity files as named sources', async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
  (getCompilerVersions as jest.Mock).mockResolvedValue({
    releases: { '0.8.20': 'soljson-v0.8.20.js' },
    latestRelease: '0.8.20',
  });
  (solidityCompiler as jest.Mock).mockResolvedValue({
    contracts: {
      'App.sol': {
        App: {
          abi: [{ type: 'constructor', inputs: [] }],
          evm: { bytecode: { object: '6000' } },
        },
      },
    },
  });

  render(<App />);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /compile/i })).toBeEnabled()
  );

  const input = screen.getByLabelText(/upload \.sol files/i);
  const token = new File(['contract Token {}'], 'Token.sol', {
    type: 'text/plain',
  });
  const app = new File(
    ['import "./Token.sol"; contract App is Token {}'],
    'App.sol',
    { type: 'text/plain' }
  );
  fireEvent.change(input, { target: { files: [token, app] } });

  expect(await screen.findByRole('button', { name: 'Token.sol' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'App.sol' })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: /compile/i }));
  await waitFor(() => expect(solidityCompiler).toHaveBeenCalledTimes(1));
  expect(await screen.findByText('1 contract')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Copy bytecode' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Copy ABI' }));
  expect(writeText).toHaveBeenCalledWith(
    JSON.stringify([{ type: 'constructor', inputs: [] }], null, 2)
  );
  expect(solidityCompiler).toHaveBeenCalledWith(
    expect.objectContaining({
      sources: {
        'Token.sol': 'contract Token {}',
        'App.sol': 'import "./Token.sol"; contract App is Token {}',
      },
    })
  );
});
