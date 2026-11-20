import { renderToStaticMarkup } from "react-dom/server";
import { it, vi } from "vitest";

import { adminCopy } from "../../i18n/adminChrome";
import { AdminAccessLayout } from "./AdminAccessLayout";
import { CloudflareGuide } from "./CloudflareGuide";
import { CloudflareWorkerGuide } from "./CloudflareWorkerGuide";
import { GUIDED_PROGRESS_COPY } from "./GuidedOnboardingView";
import { MaintenanceSetup } from "./MaintenanceSetup";
import { OnboardingStepper } from "./OnboardingStepper";
import { SiteLanguages } from "./SiteLanguages";
import { TailscaleLivePanel } from "./TailscaleLivePanel";
import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { initialGuidedOnboardingState } from "./guidedOnboarding";

it("sweeps setup, language controls, and the admin access shell", () => {
  const state = initialGuidedOnboardingState();
  expectAdminChrome((locale) =>
    renderToStaticMarkup(
      <AdminAccessLayout
        headingId="fixture-heading"
        locale={locale}
        mode="loading"
        title="RepoNPC"
      >
        <OnboardingStepper
          locale={locale}
          state={state}
          copy={adminCopy(locale, GUIDED_PROGRESS_COPY)}
        />
        <SiteLanguages
          disabled={false}
          locale={locale}
          onChange={vi.fn()}
          state={state}
        />
      </AdminAccessLayout>,
    ),
  );
});

it("sweeps local maintenance and connection guides", () => {
  expectAdminChrome((locale) =>
    renderToStaticMarkup(
      <>
        <MaintenanceSetup locale={locale} sendRequest={vi.fn()} />
        <TailscaleLivePanel
          gateway={null}
          locale={locale}
          onChanged={vi.fn()}
          pagesOrigin={null}
          request={vi.fn()}
        />
        <CloudflareGuide locale={locale} visitorPort="8001" />
        <CloudflareWorkerGuide locale={locale} visitorPort="8001" />
      </>,
    ),
  );
});
