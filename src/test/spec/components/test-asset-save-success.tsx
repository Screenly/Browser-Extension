'use strict';

/// <reference types="jasmine" />
/* global describe, afterEach, it, expect */

import { cleanup, render } from '@testing-library/react';
import { Provider } from 'react-redux';

import { AssetSaveSuccess } from '@/components/asset-save-success';
import { store } from '@/store';

describe('AssetSaveSuccess', function () {
  afterEach(cleanup);

  const renderWith = (link: string): string =>
    render(
      <Provider store={store}>
        <AssetSaveSuccess assetDashboardLink={link} />
      </Provider>,
    ).container.textContent ?? '';

  it('offers the asset when there is a link', function () {
    const text = renderWith('https://acme.screenlyapp.com/manage/assets/1');

    expect(text).toContain('View Asset');
    expect(text).not.toContain('API token');
  });

  it('explains the missing link when there is none', function () {
    const text = renderWith('');

    expect(text).toContain('Web page saved!');
    expect(text).not.toContain('View Asset');
    expect(text).toContain('Read access to Workspace');
  });
});
