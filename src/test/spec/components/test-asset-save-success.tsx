'use strict';

/// <reference types="jasmine" />
/* global describe, afterEach, it, expect */

import { cleanup, render, RenderResult } from '@testing-library/react';
import { Provider } from 'react-redux';

import { AssetSaveSuccess } from '@/components/asset-save-success';
import { store } from '@/store';

describe('AssetSaveSuccess', function () {
  afterEach(cleanup);

  const renderWith = (link: string): RenderResult =>
    render(
      <Provider store={store}>
        <AssetSaveSuccess assetDashboardLink={link} />
      </Provider>,
    );

  it('offers the asset when there is a link', function () {
    const view = renderWith('https://acme.screenlyapp.com/manage/assets/1');

    expect(view.getByRole('button', { name: 'View Asset' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Back' })).toBeTruthy();
    expect(view.queryByRole('alert')).toBeNull();
  });

  it('warns about the missing link and labels the back button', function () {
    const view = renderWith('');

    expect(view.container.textContent).toContain('Web page saved!');
    expect(view.getByRole('alert').textContent).toContain(
      'Read access to Workspace',
    );

    expect(view.queryByRole('button', { name: 'View Asset' })).toBeNull();
    expect(view.getByRole('button').textContent).toBe('Back');
  });
});
