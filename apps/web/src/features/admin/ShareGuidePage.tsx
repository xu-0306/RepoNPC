import { useRef, type ReactNode } from "react";
import { adminTemplate, copyFor } from "../../i18n/adminChrome";
import { chromeLocale, type LanguageTag } from "../../i18n/languages";
import { pagesDownloadLabel, pagesSite } from "./sharing";
import { sectionRef } from "./sharingSections";
import "./shareGuide.css";

type Site = NonNullable<ReturnType<typeof pagesSite>>;
type Step = {
  title: string;
  lines: string[];
  picture: ReactNode;
  links?: [href: string, label: string][];
  note?: string;
};

function siteFromHash(hash: string) {
  try {
    return pagesSite(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}

/** The pictures are drawings with GitHub's own English labels, not screenshots. */
function steps(locale: LanguageTag, site: Site): Step[] {
  const zh = chromeLocale(locale) === "zh-TW";
  const t = (zhText: string, enText: string) => copyFor(locale, zhText, enText);
  const saveAndDownload = pagesDownloadLabel(locale, true);
  const downloadOnly = pagesDownloadLabel(locale, false);
  const { login, repository, url } = site;
  const repo = `https://github.com/${login}/${repository}`;
  const profile = `https://github.com/${login}/${login}`;
  const section = sectionRef(locale, "profile");
  return [
    {
      title: t("建立放網站的 repository", "Create the website repository"),
      lines: [
        t(
          "按下面的按鈕。名稱已經填好。",
          "Select the button below. The name is filled in.",
        ),
        t(
          "在 GitHub 按綠色的 Create repository。",
          "On GitHub, select the green Create repository button.",
        ),
      ],
      picture: (
        <>
          Repository name <span className="share-guide__box">{repository}</span>
          <br />
          Visibility <span className="share-guide__box">Public</span>
          <br />
          <span className="share-guide__go share-guide__hit">
            Create repository
          </span>
        </>
      ),
      links: [
        [
          `https://github.com/new?name=${repository}&visibility=public`,
          t("開啟 GitHub 建立頁", "Open the GitHub create page"),
        ],
      ],
      note:
        repository === `${login}.github.io`
          ? t(
              `GitHub 說名稱已經存在時，你已經有一個網站。不要上傳到那裡。改建一個叫 portfolio 的 repository。再把 Pages 網址改成 https://${login}.github.io/portfolio/。`,
              `If GitHub says the name already exists, you already have a website. Do not upload there. Create a repository named portfolio. Then change the Pages URL to https://${login}.github.io/portfolio/.`,
            )
          : t(
              "GitHub 說名稱已經存在時，先打開它看看。裡面有別的網站時，不要上傳到那裡。",
              "If GitHub says the name already exists, open it first. Do not upload there if it holds another website.",
            ),
    },
    {
      title: t("下載網站，再解壓縮", "Download the site and extract it"),
      lines: [
        zh
          ? adminTemplate(
              locale,
            )`回到 RepoNPC，按「${saveAndDownload}」（網址已儲存時會顯示「${downloadOnly}」）。`
          : `Return to RepoNPC. Select ${saveAndDownload} (or ${downloadOnly} if the URL is already saved).`,
        t(
          "在下載的 ZIP 檔上按右鍵，選「解壓縮全部」。",
          "Right-click the downloaded ZIP file. Choose Extract All.",
        ),
      ],
      picture: (
        <>
          📦 reponpc-site.zip →{" "}
          <span className="share-guide__box share-guide__hit">
            {t("解壓縮全部", "Extract All")}
          </span>{" "}
          → 📁 reponpc-site
        </>
      ),
    },
    {
      title: t("上傳網站", "Upload the site"),
      lines: [
        t(
          "按下面的按鈕。打開解壓縮的資料夾。",
          "Select the button below. Open the extracted folder.",
        ),
        t(
          "全選裡面的東西，拖到 GitHub 頁面。再按 Commit changes。",
          "Select everything inside. Drag it to the GitHub page. Then select Commit changes.",
        ),
        t(
          "更新時請解壓縮到空資料夾，再上傳全部檔案。舊檔仍可透過原網址讀取。",
          "For updates, extract into an empty folder and upload all the files. Older files can still be read at their original URLs.",
        ),
        t(
          "核對網站後，請對照新版 export-manifest.json，清理已停用的背景圖、語言檔和舊版檔案。若已撤回個人聲明，請特別檢查不在清單內的 owner-statement-*.txt。",
          "After checking the site, compare older files with the new export-manifest.json. Remove unused versions, backgrounds and language files. If you withdrew a statement, check for owner-statement-*.txt files missing from the new list.",
        ),
      ],
      picture: (
        <>
          <div className="share-guide__drop share-guide__hit">
            {t(
              "把資料夾裡面的東西拖到這裡",
              "Drag what is inside the folder here",
            )}
          </div>
          <div dir="ltr">
            ✓ index.html, export-manifest.json, character.png …
          </div>
          <div>
            {t(
              "✗ 不要拖整個外層資料夾",
              "✗ Do not drag the outer folder itself",
            )}
          </div>
          <div>
            {t(
              "所有檔案都在同一層，沒有子資料夾",
              "All files sit in one folder, with no subfolders",
            )}
          </div>
          <span className="share-guide__go">Commit changes</span>
        </>
      ),
      links: [[site.uploadUrl, t("開啟上傳頁", "Open the upload page")]],
      note: t(
        "看到 404 時，代表第 1 步的 repository 還沒建立，先回到第 1 步。已經建立還是打不開時，到 repository 首頁按 uploading an existing file。",
        "If you see 404, the repository from step 1 does not exist yet. Go back to step 1. If it exists and still does not open, select uploading an existing file on the repository page.",
      ),
    },
    {
      title: t("確認 Pages 已開啟", "Check that Pages is on"),
      lines: [
        t(
          "照圖選好，再按 Save。已經是這樣就不用改。",
          "Choose the values in the picture. Then select Save. Change nothing if they already match.",
        ),
      ],
      picture: (
        <>
          <b>Build and deployment</b>
          <br />
          Source <span className="share-guide__box">Deploy from a branch</span>
          <br />
          Branch <span className="share-guide__box share-guide__hit">
            main
          </span>{" "}
          <span className="share-guide__box share-guide__hit">/ (root)</span>{" "}
          <span className="share-guide__box">Save</span>
        </>
      ),
      links: [
        [`${repo}/settings/pages`, t("開啟 Pages 設定", "Open Pages settings")],
      ],
    },
    {
      title: t("核對網站", "Check the site"),
      lines: [
        t("GitHub 最多需要 10 分鐘。", "GitHub can take up to 10 minutes."),
        t(
          "回到 RepoNPC，按「核對 Pages 網站」。",
          "Return to RepoNPC. Select Check Pages site.",
        ),
      ],
      picture: (
        <>
          {url} ✓{" "}
          {t("和這台電腦的內容相同", "matches the content on this computer")}
        </>
      ),
      links: [[url, t("打開你的網站", "Open your website")]],
    },
    {
      title: t(
        "把名片放到你的 GitHub 首頁",
        "Put the card on your GitHub profile",
      ),
      lines: [
        t(
          `已經有個人頁 README：回到 RepoNPC ${section}，按「複製名片」，打開 ${login}/${login} 的 README.md 按鉛筆按鈕貼上並儲存。`,
          `Already have a profile README: return to RepoNPC ${section}, select Copy card, open README.md in ${login}/${login}, select the pencil button, paste, and save.`,
        ),
        t(
          `還沒有個人頁 README：回到 RepoNPC ${section}，按「下載 README.md」，上傳到下面的 repository，再按 Commit changes。`,
          `No profile README yet: return to RepoNPC ${section}, select Download README.md, upload that file to the repository below, then select Commit changes.`,
        ),
        t(
          "打開你的 GitHub 首頁。點名片，確認網站能正常開啟。",
          "Open your GitHub profile. Select the card and check that your website opens.",
        ),
      ],
      picture: (
        <>
          README.md →{" "}
          <span className="share-guide__box share-guide__hit">
            {login}/{login}
          </span>
        </>
      ),
      links: [
        [
          `${profile}/upload`,
          t("開啟 README 上傳頁", "Open the README upload page"),
        ],
        [
          `https://github.com/new?name=${login}&visibility=public`,
          t("沒有這個 repository：建立它", "No such repository: create it"),
        ],
        [
          `https://github.com/${login}`,
          t("打開 GitHub 首頁", "Open your profile"),
        ],
      ],
      note: t(
        "那裡已經有 README.md 時，先保存原本的內容。上傳會取代舊檔。",
        "If a README.md is already there, keep a copy of it first. Uploading replaces the old file.",
      ),
    },
  ];
}

export function ShareGuidePage({
  locale,
  hash,
}: {
  locale: LanguageTag;
  hash: string;
}) {
  const t = (zhText: string, enText: string) => copyFor(locale, zhText, enText);
  const list = useRef<HTMLOListElement>(null);
  const site = siteFromHash(hash);
  const setAll = (open: boolean) =>
    list.current
      ?.querySelectorAll("details")
      .forEach((details) => (details.open = open));

  return (
    <main className="share-guide px-body" lang={locale}>
      <h1>{t("把網站放上 GitHub", "Put your website on GitHub")}</h1>
      {!site ? (
        <p role="alert">
          {t(
            "沒有可用的網站網址。回到 RepoNPC，填好 Pages 網址，再按「看圖解步驟」。",
            "No usable website URL. Return to RepoNPC, enter the Pages URL, then select See the picture guide.",
          )}
        </p>
      ) : (
        <>
          <p className="share-guide__site">
            {t("你的網站網址：", "Your website URL: ")}
            <b>{site.url}</b>
          </p>
          <div className="share-guide__actions">
            <button
              className="px-button px-button--secondary"
              type="button"
              onClick={() => setAll(true)}
            >
              {t("全部展開", "Open all")}
            </button>
            <button
              className="px-button px-button--secondary"
              type="button"
              onClick={() => setAll(false)}
            >
              {t("全部收合", "Close all")}
            </button>
          </div>
          <ol ref={list}>
            {steps(locale, site).map((step, index) => (
              <li key={index}>
                <details className="px-panel" open>
                  <summary>
                    <span className="share-guide__num">{index + 1}</span>
                    {step.title}
                  </summary>
                  {step.lines.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                  <figure className="share-guide__picture">
                    <figcaption>
                      {t("示意圖（僅供對照）：", "Drawing (for reference): ")}
                      {step.title}
                    </figcaption>
                    {step.picture}
                  </figure>
                  {step.links && (
                    <div className="share-guide__actions">
                      {step.links.map(([href, label], link) => (
                        <a
                          className={`px-button px-button--${link ? "quiet" : "primary"}`}
                          href={href}
                          key={href}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          {label} ↗
                        </a>
                      ))}
                    </div>
                  )}
                  {step.note && <p className="px-meta">{step.note}</p>}
                </details>
              </li>
            ))}
          </ol>
        </>
      )}
    </main>
  );
}
