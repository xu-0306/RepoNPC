import { adminCopy } from "../i18n/adminChrome";
import { lazy, Suspense, useEffect, useState } from "react";

import { AdminAccessLayout } from "../features/admin/AdminAccessLayout";
import { resolveLocaleIn, storeLocale } from "../i18n/initialLocale";
import {
  LANGUAGES,
  chromeLocale,
  type LanguageTag as Locale,
} from "../i18n/languages";
import { VisitorApp } from "./VisitorApp";

export { consumeSse, type SseEvent } from "./sse";

const ADMIN_LOADING_COPY: Record<ReturnType<typeof chromeLocale>, string> = {
  "zh-TW": "正在載入管理介面…",
  en: "Loading admin…",
};

const ShareGuidePage = lazy(() =>
  import("../features/admin/ShareGuidePage").then((module) => ({
    default: module.ShareGuidePage,
  })),
);

const AdminPage = lazy(() =>
  import("../features/admin/AdminPage").then((module) => ({
    default: module.AdminPage,
  })),
);

export function App() {
  return window.location.pathname.startsWith("/admin") ? (
    <AdminRouter />
  ) : (
    <VisitorApp />
  );
}

function AdminRouter() {
  const [locale, setLocale] = useState<Locale>(() =>
    resolveLocaleIn(
      LANGUAGES.map(({ tag }) => tag),
      "zh-TW",
    ),
  );
  useEffect(() => syncDocumentLanguage(locale), [locale]);
  // Static instructions: no sign-in, no API call, nothing stored.
  if (window.location.pathname === "/admin/share-guide")
    return (
      <Suspense fallback={null}>
        <ShareGuidePage locale={locale} hash={window.location.hash} />
      </Suspense>
    );
  return (
    <Suspense
      fallback={
        <AdminAccessLayout
          locale={locale}
          title="RepoNPC"
          headingId="admin-loading-heading"
          mode="loading"
        >
          <p className="admin-auth__status" role="status">
            {adminCopy(locale, ADMIN_LOADING_COPY)}
          </p>
        </AdminAccessLayout>
      }
    >
      <AdminPage
        locale={locale}
        onLocaleChange={(next) => {
          setLocale(next);
          storeLocale(next);
        }}
      />
    </Suspense>
  );
}

export function syncDocumentLanguage(locale: Locale) {
  document.documentElement.lang = locale;
}
