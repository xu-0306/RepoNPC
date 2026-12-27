# GitHub Pages 手動分享 / Manual sharing

This guide accompanies approved A5. Implementation verification is in progress;
no site has been uploaded or externally verified by this task.

## RepoNPC

下載的 README.md 只顯示一張置中的 NPC 名片。訪客點擊名片後即可到 Pages 查看介紹和專案。
先在產品內按「預覽 README 內容」。Pages 尚未核對時，內容與名片會標示
**本機預覽・尚未上線**。這只顯示已套用的公開內容，不會連到尚未核對的
Pages 或 Funnel，也不能當成可分享的檔案。若尚未準備 NPC，先完成本機準備。
完成頁的名片則是目前設定草稿的預覽；套用前不會改變訪客版本。

The downloaded README.md displays one centered NPC card. Select it to see the introduction and projects on Pages.
Select **Preview README content** inside RepoNPC first. Before verification,
the README and card say **Local preview · not published**. They show the applied
public content with local relative paths, without an unchecked Pages/Funnel
destination. Prepare the local NPC first if no applied bundle exists. The card
on draft completion previews the current draft; applying is a separate step.
Simplified Chinese uses **本机预览・尚未上线**. Supported site languages are
Traditional Chinese (`zh-TW`), Simplified Chinese (`zh-CN`), and English (`en`);
Spanish (`es`) was removed on 2026-12-25. Download and formal sharing stay locked
until verification passes.

管理頁的 Pages 區塊填網站網址後，按**看圖解步驟**，另一個分頁會列出六個步驟與
GitHub 連結，可全部展開或收合。網址通常是 `https://帳號.github.io/`，repository
名稱就是 `帳號.github.io`。已經有同名網站時，改用另一個 repository，不要覆蓋。
要先按**儲存並準備 NPC**，再按**儲存網址並下載網站 ZIP**（已儲存網址時為**下載網站 ZIP 檔**），上傳後才能按**核對 Pages 網站**。

Enter the website URL in the Pages section, then select **See the picture
guide**. A second tab lists six steps with GitHub links and can open or close
them all. The URL is usually `https://<account>.github.io/`, so the repository is
named `<account>.github.io`. If that site already exists, use another repository
instead of overwriting it. Select **Save and prepare NPC** first, then select
**Save URL and download website ZIP** (or **Download website ZIP file** once saved);
**Check Pages site** unlocks once the URL is saved and an NPC is prepared.

1. 在私人管理頁填入一個 HTTPS Pages 完整網址，例如
   `https://example.github.io/` 或 `https://example.github.io/portfolio/`。
   不需要 Funnel、Tailscale 或其他網址；RepoNPC 會自己從這個網址取得網域。
2. 檢查自動預覽的公開內容與所有語言的問答核准，再按「儲存網址並下載網站 ZIP」（網址已儲存時為「下載網站 ZIP 檔」），
   下載 `reponpc-site.zip`，確認下載完成並解壓縮。
   按「開啟 GitHub Pages 上傳頁」，確認是自己的網站專案，再把解壓縮後的所有檔案拖到 GitHub，按 **Commit changes**。所有檔案都在同一層，沒有子資料夾。
   更新時請解壓縮到空資料夾，再上傳全部檔案。新版程式、樣式與字型使用固定檔名，會替換同名檔。
3. 網站發布後回到 RepoNPC，按「核對 Pages 網站」。RepoNPC 會讀取
   `export-manifest.json` 列出的每個檔案；全部都與本機重新建立的匯出內容逐位元組
   相符時，才會標示為已核對並提供 Pages 卡片連結。
   **清理舊檔。** 核對只檢查新版清單內的檔案。舊版本、停用的語言檔和已移除或換格式的背景圖仍可能透過原網址讀取。個人聲明檔 `owner-statement-*.txt` 依引用版本命名，更新或撤回聲明時，請對照新版 `export-manifest.json`，手動移除已確認不再使用的舊檔。保留清單本身和其他專案檔案。
4. 核對成功後，「GitHub 個人頁」區塊會直接提供兩種做法：
   - **已經有個人頁 README：**按「複製名片」貼入既有 README，保留原文。名片直接引用已核對 Pages 網站上的 `card-light-<語言>.gif`，不必另外上傳圖片。
   - **還沒有個人頁 README：**先按「預覽 README 內容」核對完整檔案，再按「下載 README.md」。下載時會再次核對目前內容與 Pages 公開卡片，將檔案放到「與 GitHub 帳號同名的公開 repository」根目錄。
   RepoNPC 不會自動覆寫 README；手動下載／上傳卡片 GIF 保留在選填區。
5. （選填，最後一步）要讓訪客取得即時回答，才需要 Tailscale：先在這台電腦
   安裝並登入（並依官方說明開啟 HTTPS 憑證與 Funnel，只需一次），然後在
   「即時聊天」區按「開啟即時聊天」，RepoNPC 會自動設定，不必填網址或輸入
   指令。接著重新下載網站、重新上傳並再核對一次。沒有這一步時，頁面仍可
   使用，訪客看到常見問答與「休息中」訊息。有自己的網域時，也可在同一區改選
   Cloudflare Tunnel，並照畫面上的步驟設定一次。 沒有自己的網域也可選 Cloudflare Workers，依畫面部署後使用免費的 workers.dev 網址；公開測試版的免費條件可能改變。

Enter one full HTTPS Pages URL. No Funnel, Tailscale or second address is needed;
RepoNPC takes the domain from the URL. Review the automatically previewed
public content and approved FAQ across all site languages, then select **Save URL and download website ZIP** (or **Download website ZIP file** if the URL is already saved)
for `reponpc-site.zip`. Confirm the download completed and extract
it into an empty folder. Select **Open the GitHub Pages upload page**, check the
repository name, drag every extracted file to GitHub and select **Commit changes**.
All files sit in one folder with no subfolders. Scripts, styles and fonts keep
their names across updates. GitHub replaces matching files. After publication,
choose **Check Pages site** in RepoNPC. Every file listed in `export-manifest.json`
must match the locally rebuilt export byte for byte before the page is marked
verified and its card link is offered.

**Clean up older files.** Verification covers only files on the new list.
Older versions, retired languages and removed or replaced background formats
may still be readable at their original URLs. Each cited version of an owner
statement has its own `owner-statement-*.txt` file. When updating or withdrawing
a statement, compare the files with the new `export-manifest.json` and remove
only those you have confirmed are unused. Keep the manifest itself and unrelated
repository files.

After verification succeeds, the GitHub profile section offers two choices directly:
if you already have a profile README, select Copy card and paste the snippet
into your existing README (it references the verified Pages site's
`card-light-<locale>.gif`, so no separate image upload is needed); if you do
not have a profile README yet, preview with Preview README content and select
Download README.md to upload to the root of a public repository with the same
name as your GitHub account. Download rechecks the current snapshot and public
Pages card. RepoNPC never overwrites README automatically; the manual GIF
upload path stays under the optional disclosure.
Live chat is optional and last: only if visitors should get live answers, install
Tailscale and sign in on this computer (turn on HTTPS certificates and Funnel in
the official Tailscale pages once), select Turn on live chat in the Live chat
section (RepoNPC sets Funnel up for you; no URL or command is needed), then
download, upload and verify the site again. Without it the page still works and
shows the FAQ and a resting message. If you own a domain you can instead choose
Cloudflare Tunnel in the same section and follow the steps it shows. Without your own domain, select Cloudflare Workers instead and follow the steps to deploy a Worker and use its free workers.dev address. The open beta's free terms may change.

核對內容與即時聊天（Funnel）的外網檢查是不同紀錄。已匯出的 FAQ 是匯出時的核准快照；
之後在主機撤回核准，無法立即撤回已下載的副本。更新後由擁有者決定是否
重新匯出、上傳、核對；本機內容變更不會自動清除既有的 Pages 核對狀態。

Content verification and the live chat (Funnel) external check are separate records.
Exported FAQ is approved at export time; later withdrawal cannot revoke a
downloaded copy. After a content change, the owner decides when to export,
upload and verify again; local changes do not automatically clear an existing
Pages verification.

The export endpoint is a read-only authenticated `GET` returning `application/zip`, fetched after any URL save succeeds so error responses show an actionable message instead of a failed browser download. Verification is an authenticated,
CSRF-protected empty-body `POST`; it fetches only the configured Pages entrance
and manifest. The separate readonly README endpoint also checks the fixed Pages
GIF before returning the exact preview/download content. README failures explain
how to upload and verify again; content above the 500 KiB display boundary must
be shortened and republished. It does not upload to GitHub or activate a site.

## GitHub：設定發布來源 / Set the publishing source

GitHub 官方步驟：進入 repository 的 **Settings → Pages**，選擇
**Deploy from a branch**，指定放有匯出內容的 branch 與 folder，再按 Save。
網站類型與網址以 [GitHub Pages 說明](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
為準；下列截圖來自 [官方發布來源指南](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
（2026-09-29 查核）。

Open **Settings → Pages**, choose **Deploy from a branch**, select the branch
and folder holding your export, then save. The linked official guide includes
the current instructions and screenshots.

![GitHub repository Settings tab / repository 的 Settings](https://docs.github.com/assets/cb-28260/images/help/repository/repo-actions-settings.png)

![Choose the publishing branch / 選擇發布 branch](https://docs.github.com/assets/cb-47265/images/help/pages/publishing-source-drop-down.png)

![Choose the publishing folder / 選擇發布 folder](https://docs.github.com/assets/cb-24510/images/help/pages/publishing-source-folder-drop-down.png)

GitHub 列出的網站上限為 1 GB、每月頻寬軟限 100 GB；RepoNPC 檢查匯出大小，
不量測 GitHub 每月流量。[官方限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

GitHub documents a 1 GB site limit and a 100 GB monthly soft bandwidth limit.
RepoNPC checks export size; it does not measure GitHub traffic.
