import { CheckMark } from '@/components/check-mark';
import { useDispatch } from 'react-redux';
import { navigateToProposal } from '@/utils/navigation';
import { HomeIcon } from '@/components/home-icon';

interface SuccessProps {
  assetDashboardLink: string;
}

export const AssetSaveSuccess: React.FC<SuccessProps> = ({
  assetDashboardLink,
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
              <p className="text-muted" id="missing-link-help">
                There is no link to the asset because your workspace
                couldn&apos;t be looked up. Your API token may not have Read
                access to Workspace.
              </p>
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
            <button
              className="btn btn-primary d-flex align-items-center justify-content-center"
              onClick={handleHomeButtonClick}
            >
              <HomeIcon width={16} height={16} />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
