// @vitest-environment jsdom

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import App from '../client/src/App.jsx';

describe('Protected client routes', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/workspace');
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    cleanup();
  });

  it('redirects an unsigned visitor from the analyzer to sign-in', async () => {
    render(React.createElement(App));

    expect(await screen.findByRole('heading', { name: 'Sign in to BriefReady' })).toBeTruthy();
    expect(window.location.pathname).toBe('/signin');
  });
});
