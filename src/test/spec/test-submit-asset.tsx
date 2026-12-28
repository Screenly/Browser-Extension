'use strict';

/// <reference types="jasmine" />
/* global describe, beforeEach, afterEach, it, expect, spyOn, CustomEvent */

import { configureStore } from '@reduxjs/toolkit';
import popupReducer from '@/features/popup-slice';
import assetReducer, { setProposal } from '@/features/asset/slice';
import { submitAsset } from '@/features/asset/thunks/submit-asset';
import type { store as appStore } from '@/store';

const asset = { id: 'asset-1', team_id: 'team-1', status: 'finished' };

const respond = (body: unknown, status = 200): Promise<Response> =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const createStore = (): typeof appStore =>
  configureStore({ reducer: { popup: popupReducer, asset: assetReducer } });

describe('submitAsset', function () {
  let store: typeof appStore;
  let fetchSpy: jasmine.Spy;
  let links: string[];
  let originalCustomEvent: typeof globalThis.CustomEvent;

  const recordLink = (event: Event): void => {
    links.push((event as CustomEvent<string>).detail);
  };

  const submitWith = async (
    assets: () => Promise<Response>,
    teams: () => Promise<Response>,
  ): Promise<void> => {
    fetchSpy.and.callFake((url: string) =>
      url.includes('/teams/') ? teams() : assets(),
    );
    await store.dispatch(submitAsset());
  };

  beforeEach(function () {
    fetchSpy = spyOn(globalThis, 'fetch');

    // jsdom only dispatches events created by its own constructor.
    originalCustomEvent = globalThis.CustomEvent;
    globalThis.CustomEvent = window.CustomEvent;

    links = [];
    document.addEventListener('set-asset-dashboard-link', recordLink);

    store = createStore();
    store.dispatch(
      setProposal({
        user: { token: 'test-token' },
        title: 'Example',
        url: 'https://example.com',
        cookieJar: [],
      }),
    );
  });

  afterEach(function () {
    document.removeEventListener('set-asset-dashboard-link', recordLink);
    globalThis.CustomEvent = originalCustomEvent;
  });

  it('links to the asset when the team is found', async function () {
    await submitWith(
      () => respond([asset]),
      () => respond([{ id: 'team-1', domain: 'acme' }]),
    );

    expect(store.getState().popup.showSuccess).toBeTrue();
    expect(links).toEqual([
      'https://acme.screenlyapp.com/manage/assets/asset-1',
    ]);
  });

  it('reports success without a link when no team is returned', async function () {
    await submitWith(
      () => respond([asset]),
      () => respond([]),
    );

    expect(store.getState().popup.showSuccess).toBeTrue();
    expect(store.getState().asset.error.show).toBeFalse();
    expect(links).toEqual(['']);
  });

  it('reports success without a link when the team lookup is rejected', async function () {
    await submitWith(
      () => respond([asset]),
      () => respond({ error: 'Forbidden' }, 403),
    );

    expect(store.getState().popup.showSuccess).toBeTrue();
    expect(links).toEqual(['']);
  });

  it('can save an unreachable page with verification bypassed', async function () {
    await submitWith(
      () => respond({ type: ['AssetUnreachableError'] }, 400),
      () => respond([]),
    );

    expect(store.getState().asset.bypassVerification).toBeTrue();
    expect(store.getState().asset.buttonState).toBe('add');

    await submitWith(
      () => respond([asset]),
      () => respond([]),
    );

    const post = fetchSpy.calls
      .allArgs()
      .filter(([, init]) => init.method === 'POST')
      .pop();

    expect(JSON.parse(post?.[1].body).disable_verification).toBeTrue();
    expect(store.getState().popup.showSuccess).toBeTrue();
  });

  it('asks to sign in again when the token is rejected', async function () {
    await submitWith(
      () => respond({ error: 'Authentication failed' }, 401),
      () => respond([]),
    );

    expect(store.getState().asset.error.message).toBe(
      'Screenly authentication failed. Try signing out and back in again.',
    );

    expect(store.getState().asset.buttonState).toBe('add');
  });

  it('explains the missing access when the token cannot save', async function () {
    await submitWith(
      () => respond({ error: 'API token lacks the content:write scope' }, 403),
      () => respond([]),
    );

    expect(store.getState().popup.showSuccess).toBeFalse();
    expect(store.getState().asset.error.message).toBe(
      "Your API token doesn't have Write access to Content. Create a token with this access, then sign in again.",
    );

    expect(store.getState().asset.buttonState).toBe('add');
  });

  it('shows the HTTP status when an error response is not JSON', async function () {
    await submitWith(
      () => Promise.resolve(new Response('<html></html>', { status: 502 })),
      () => respond([]),
    );

    expect(store.getState().asset.error.message).toBe(
      'Failed to save web page: Error: Screenly returned an unexpected response (HTTP 502)',
    );
  });

  it('shows the real message for errors that are not API responses', async function () {
    await submitWith(
      () => respond([]),
      () => respond([]),
    );

    expect(store.getState().popup.showSuccess).toBeFalse();
    expect(store.getState().asset.error.message).toBe(
      'Failed to save web page: Error: No asset data returned',
    );
  });
});
