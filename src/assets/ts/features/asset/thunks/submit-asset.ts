import { createAsyncThunk } from '@reduxjs/toolkit';
import { AppDispatch, RootState } from '@/types/store';
import { buildCookieHeader } from '@/utils/cookies';
import {
  getAssetDashboardLink,
  getTeamInfo,
  createWebAsset,
  updateWebAsset,
} from '@/main';
import { ApiError, User } from '@/types/core';
import {
  setButtonState,
  setError,
  setBypassVerification,
} from '@/features/asset/slice';
import { notifyAssetSaveSuccess } from '@/features/popup-slice';
import { pollAssetStatus } from '@/features/asset/thunks/poll-asset-status';

// The asset is already saved by the time this runs, and the API can return no
// rows for the asset's team, so a failed lookup only costs us the link.
async function findAssetDashboardLink(
  user: User,
  assetId: string,
  teamId: string,
): Promise<string> {
  try {
    const teams = await getTeamInfo(user, teamId);
    const domain = teams?.[0]?.domain;
    return domain ? getAssetDashboardLink(assetId, domain) : '';
  } catch {
    return '';
  }
}

export const submitAsset = createAsyncThunk<
  void,
  void,
  { state: RootState; dispatch: AppDispatch }
>('asset/submitAsset', async (_, { getState, dispatch }) => {
  const state = getState();
  const { proposal, buttonState, saveAuthentication, bypassVerification } =
    state.asset;

  if (!proposal || buttonState === 'loading') {
    return;
  }

  dispatch(setButtonState('loading'));
  let headers: Record<string, string> = {};

  if (saveAuthentication && proposal.cookieJar) {
    headers = {
      Cookie: buildCookieHeader(proposal.cookieJar),
    };
  }

  const assetState = proposal.state;

  try {
    const result = !assetState
      ? await createWebAsset(
          proposal.user,
          proposal.url,
          proposal.title,
          headers,
          bypassVerification,
          navigator.userAgent,
        )
      : await updateWebAsset(
          assetState.assetId,
          proposal.user,
          proposal.url,
          proposal.title,
          headers,
          bypassVerification,
          navigator.userAgent,
        );

    if (result.length === 0) {
      throw new Error('No asset data returned');
    }

    if (!assetState) {
      const success = await dispatch(
        pollAssetStatus({
          assetId: result[0].id,
          user: proposal.user,
        }),
      ).unwrap();

      if (!success) {
        return;
      }
    }

    dispatch(setButtonState(assetState ? 'update' : 'add'));

    const event = new CustomEvent('set-asset-dashboard-link', {
      detail: await findAssetDashboardLink(
        proposal.user,
        result[0].id,
        result[0].team_id,
      ),
    });
    document.dispatchEvent(event);

    dispatch(notifyAssetSaveSuccess());
  } catch (error: unknown) {
    const apiError = error as ApiError;
    if (apiError.statusCode === 401) {
      dispatch(
        setError({
          show: true,
          message:
            'Screenly authentication failed. Try signing out and back in again.',
        }),
      );
      return;
    }

    try {
      // Only API responses have a JSON body. Anything else is an ordinary
      // error, whose own message is the one worth showing.
      if (typeof apiError?.json !== 'function') {
        throw error;
      }

      // Gateway errors come back as HTML, so report the status instead of the
      // parse failure.
      const errorJson = await apiError.json().catch(() => {
        throw new Error(
          `Screenly returned an unexpected response (HTTP ${apiError.status})`,
        );
      });
      if (errorJson.type && errorJson.type[0] === 'AssetUnreachableError') {
        dispatch(setBypassVerification(true));
        dispatch(
          setError({
            show: true,
            message:
              "Screenly couldn't reach this web page. To save it anyhow, use the Bypass Verification option.",
          }),
        );
      } else if (/lacks the .+ scope/.test(errorJson.error ?? '')) {
        throw new Error(
          `${errorJson.error}. Sign in with a token that has this access.`,
        );
      } else if (!errorJson.type) {
        throw JSON.stringify(errorJson);
      } else {
        throw new Error('Unknown error');
      }
    } catch (jsonError) {
      const prefix = assetState
        ? 'Failed to update asset'
        : 'Failed to save web page';

      dispatch(
        setError({
          show: true,
          message: `${prefix}: ${jsonError}`,
        }),
      );

      dispatch(setButtonState(assetState ? 'update' : 'add'));
    }
  }
});
