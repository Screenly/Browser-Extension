/// <reference types="chrome"/>
/* global browser */
'use strict';

import normalizeUrl from 'normalize-url';
import {
  AssetResponse,
  ApiResponseData,
  UserResponse,
  TeamResponse,
} from '@/types/screenly-api';
import { User, RequestInit } from '@/types/core';
import { API_BASE_URL, API_VERSION } from '@/constants';

// `fetch` rejects with a differently worded TypeError in each browser when the
// request never gets a response.
export class ConnectionError extends Error {
  constructor() {
    super(
      "Couldn't reach Screenly. Check your internet connection, then try again.",
    );
    this.name = 'ConnectionError';
  }
}

export function callApi(
  method: string,
  url: string,
  data: object | null,
  token?: string,
): Promise<ApiResponseData[]> {
  const init: RequestInit = {
    method: method,
    headers: {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
  };

  if (data !== undefined && data !== null) {
    init.body = JSON.stringify(data);
  }

  if (token) {
    init.headers['Authorization'] = `Token ${token}`;
  }

  return fetch(`${API_BASE_URL}/${url}`, init)
    .catch(() => {
      throw new ConnectionError();
    })
    .then((response) => {
      if (!(response.status >= 200 && response.status < 300)) {
        throw response;
      }

      return response.json();
    });
}

export function getUser(): Promise<User> {
  return browser.storage.sync.get(['token']);
}

export function createWebAsset(
  user: User,
  url: string,
  title: string,
  headers: object | null,
  disableVerification: boolean,
  userAgent: string,
): Promise<AssetResponse[]> {
  return callApi(
    'POST',
    `${API_VERSION}/assets/`,
    {
      source_url: url,
      title: title,
      headers: headers,
      disable_verification: disableVerification,
      user_agent: userAgent,
    },
    user.token,
  ).then((response: ApiResponseData[]) => {
    return response as AssetResponse[];
  });
}

export function updateWebAsset(
  assetId: string | null,
  user: User,
  url: string,
  title: string,
  headers: object | null,
  disableVerification: boolean,
  userAgent: string,
): Promise<AssetResponse[]> {
  const params = new URLSearchParams({ id: `eq.${assetId || ''}` });

  return callApi(
    'PATCH',
    `${API_VERSION}/assets/?${params.toString()}`,
    {
      // API expects snake_case, so we transform from camelCase
      title: title,
      headers: headers,
      disable_verification: disableVerification,
      user_agent: userAgent,
    },
    user.token,
  ).then((response: ApiResponseData[]) => {
    return response as AssetResponse[];
  });
}

export function getWebAsset(
  assetId: string | null,
  user: User,
): Promise<AssetResponse[]> {
  const params = new URLSearchParams({ id: `eq.${assetId || ''}` });

  return callApi(
    'GET',
    `${API_VERSION}/assets/?${params.toString()}`,
    null,
    user.token,
  ).then((response: ApiResponseData[]) => {
    return response as AssetResponse[];
  });
}

export function getTeamInfo(
  user: User,
  teamId: string,
): Promise<TeamResponse[]> {
  const params = new URLSearchParams({ id: `eq.${teamId || ''}` });

  return callApi(
    'GET',
    `${API_VERSION}/teams/?${params.toString()}`,
    null,
    user.token,
  ).then((response: ApiResponseData[]) => {
    return response as TeamResponse[];
  });
}

export async function getUserData(user: User): Promise<UserResponse> {
  const result = await callApi(
    'GET',
    `${API_VERSION}/users/`,
    null,
    user.token,
  ).then((response: ApiResponseData[]) => {
    return response as UserResponse[];
  });

  return result[0];
}

export function getAssetDashboardLink(
  assetId: string,
  teamDomain: string,
): string {
  return `https://${teamDomain}.screenlyapp.com/manage/assets/${assetId}`;
}

// URL normalization functions
export function normalizeUrlString(url: string): string {
  return normalizeUrl(url, {
    removeTrailingSlash: false,
    sortQueryParameters: false,
    stripWWW: false,
  });
}

export function simplifyUrl(url: string): string {
  return normalizeUrl(url, {
    removeTrailingSlash: true,
    sortQueryParameters: true,
    stripHash: true,
    stripProtocol: true,
    stripWWW: true,
  });
}
