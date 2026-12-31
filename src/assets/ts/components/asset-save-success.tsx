import { CheckMark } from '@/components/check-mark';
import { useDispatch } from 'react-redux';
import { navigateToProposal } from '@/utils/navigation';
import { HomeIcon } from '@/components/home-icon';

interface SuccessProps {
  assetDashboardLink: string;
  lookupFailed: boolean;
}

export const AssetSaveSuccess: React.FC<SuccessProps> = ({
  assetDashboardLink,
  lookupFailed,
}) => {
  const dispatch = useDispatch();

  const openAssetDashboard = (): void => {
    window.open(assetDashboardLink);
  };

  const handleHomeButtonClick = (): void => {
    navigateToProposal(dispatch);
  };

  return (
    <div className="page" id="success-page">
      <div className="d-flex flex-column">
        <section className="align-items-center d-flex flex-grow-1 justify-content-center">
          <div>
            <div className="d-flex justify-content-center align-items-center">
              <CheckMark />
            </div>
            <h3 className="text-center">Web page saved!</h3>
            <p className="text-muted">
              To show the web page on your digital sign, add the web asset to a
              playlist in your Screenly account.
            </p>
            {!assetDashboardLink && (
              <div className="alert alert-warning mb-0" role="alert">
                <strong>Can&apos;t link to this page:</strong>{' '}
                {lookupFailed
                  ? 'the link is temporarily unavailable.'
                  : 'your API token may not have Read access to Workspace.'}{' '}
                You can find the page under Content in your Screenly account.
              </div>
            )}
          </div>
        </section>
        <section>
          <div className="d-flex">
            {assetDashboardLink && (
              <button
                className="btn btn-primary w-100 me-1"
                onClick={openAssetDashboard}
              >
                <span className="label">View Asset</span>
              </button>
            )}
            {assetDashboardLink ? (
              <button
                aria-label="Back"
                className="btn btn-primary d-flex align-items-center justify-content-center"
                onClick={handleHomeButtonClick}
                title="Back"
              >
                <HomeIcon width={16} height={16} />
              </button>
            ) : (
              <button
                className="btn btn-primary w-100"
                onClick={handleHomeButtonClick}
              >
                <span className="label">Back</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
