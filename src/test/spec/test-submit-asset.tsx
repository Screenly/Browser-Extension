'use strict';

/// <reference types="jasmine" />
/* global describe, beforeEach, afterEach, it, expect, spyOn, CustomEvent */

import { configureStore } from '@reduxjs/toolkit';
import popupReducer from '@/features/popup-slice';
import assetReducer, { setProposal } from '@/features/asset/slice';
import { submitAsset } from '@/features/asset/thunks/submit-asset';
import type { DashboardLink } from '@/types/core';
import type { store as appStore } from '@/store';

const asset = { id: 'asset-1', team_id: 'team-1', status: 'finished' };

const respond = (body: unknown, status = 200): Promise<Response> =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const createStore = (): typeof appStore =>
  configureStore({ reducer: { popup: popupReducer, asset: assetReducer } });

describe('submitAsset', function () {
  let store: typeof appStore;
  let fetchSpy: jasmine.Spy;
  let links: DashboardLink[];
  let originalCustomEvent: typeof globalThis.CustomEvent;

  const recordLink = (event: Event): void => {
    links.push((event as CustomEvent<DashboardLink>).detail);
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
      {
        url: 'https://acme.screenlyapp.com/manage/assets/asset-1',
        lookupFailed: false,
      },
    ]);
  });

  it('reports success without a link when no team is returned', async function () {
    await submitWith(
      () => respond([asset]),
      () => respond([]),
    );

    expect(store.getState().popup.showSuccess).toBeTrue();
    expect(store.getState().asset.error.show).toBeFalse();
    expect(links).toEqual([{ url: '', lookupFailed: false }]);
  });

  it('reports success without a link when the team lookup is rejected', async function () {
    await submitWith(
      () => respond([asset]),
      () => respond({ error: 'Forbidden' }, 403),
    );

    expect(store.getState().popup.showSuccess).toBeTrue();
    expect(links).toEqual([{ url: '', lookupFailed: true }]);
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
      () =>
        respond(
          {
            error: 'API token lacks the apps:write or content:write scope',
            code: '42501',
          },
          403,
        ),
      () => respond([]),
    );

    expect(store.getState().popup.showSuccess).toBeFalse();
    expect(store.getState().asset.error.message).toBe(
      "Your API token doesn't have Write access to Content. Create a token with this access, then sign in again.",
    );

    expect(store.getState().asset.buttonState).toBe('add');
  });

  it('reports success when updating a page and the team lookup fails', async function () {
    store.dispatch(
      setProposal({
        user: { token: 'test-token' },
        title: 'Example',
        url: 'https://example.com',
        cookieJar: [],
        state: { assetId: 'asset-1', withCookies: false, withBypass: false },
      }),
    );
    await submitWith(
      () => respond([asset]),
      () => respond({ error: 'Server error' }, 500),
    );

    expect(fetchSpy.calls.first().args[1].method).toBe('PATCH');
    expect(store.getState().popup.showSuccess).toBeTrue();
    expect(store.getState().asset.buttonState).toBe('update');
    expect(links).toEqual([{ url: '', lookupFailed: true }]);
  });

  it('shows the API message instead of raw JSON', async function () {
    await submitWith(
      () => respond({ error: 'Insufficient privilege.', code: '42501' }, 403),
      () => respond([]),
    );

    expect(store.getState().asset.error.message).toBe(
      'Failed to save web page: Insufficient privilege.',
    );
  });

  it('says when Screenly cannot be reached', async function () {
    await submitWith(
      () => Promise.reject(new TypeError('Failed to fetch')),
      () => respond([]),
    );

    expect(store.getState().popup.showSuccess).toBeFalse();
    expect(store.getState().asset.error.message).toBe(
      "Failed to save web page: Couldn't reach Screenly. Check your internet connection, then try again.",
    );
  });

  it('reports success when the connection drops after saving', async function () {
    fetchSpy.and.callFake((_url: string, init: { method: string }) =>
      init.method === 'POST'
        ? respond([{ ...asset, status: 'none' }])
        : Promise.reject(new TypeError('Failed to fetch')),
    );
    await store.dispatch(submitAsset());

    expect(store.getState().popup.showSuccess).toBeTrue();
    expect(links).toEqual([{ url: '', lookupFailed: true }]);
  });

  it('shows the HTTP status when an error response is not JSON', async function () {
    await submitWith(
      () => Promise.resolve(new Response('<html></html>', { status: 502 })),
      () => respond([]),
    );

    expect(store.getState().asset.error.message).toBe(
      'Failed to save web page: Screenly returned an unexpected response (HTTP 502)',
    );
  });

  it('shows the real message for errors that are not API responses', async function () {
    await submitWith(
      () => respond([]),
      () => respond([]),
    );

    expect(store.getState().popup.showSuccess).toBeFalse();
    expect(store.getState().asset.error.message).toBe(
      'Failed to save web page: No asset data returned',
    );
  });
});
