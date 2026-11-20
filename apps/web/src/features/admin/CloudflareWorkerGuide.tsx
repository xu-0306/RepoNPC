import { adminTemplate, copyFor } from "../../i18n/adminChrome";
import type { AdminLocale } from "./AdminWorkspace";
import worker from "./cloudflare-worker.js?raw";
import { chromeLocale } from "../../i18n/languages";

function wranglerConfig(port: string) {
  return JSON.stringify(
    {
      name: "reponpc-chat",
      main: "worker.js",
      compatibility_date: "2026-11-17",
      vars: { LOCAL_PORT: port },
      vpc_services: [
        {
          binding: "VPC_SERVICE",
          service_id: "<YOUR_SERVICE_ID>",
          remote: true,
        },
      ],
    },
    null,
    2,
  );
}

export function CloudflareWorkerGuide({
  locale,
  visitorPort,
}: {
  locale: AdminLocale;
  visitorPort: string;
}) {
  const zh = chromeLocale(locale) === "zh-TW";
  return (
    <details className="visitor-gateway__commands">
      <summary>Cloudflare Workers</summary>
      <p>
        {copyFor(
          locale,
          "RepoNPC 不會登入 Cloudflare、儲存 Cloudflare 權杖，或啟動 cloudflared 或 Wrangler；請自行部署一次 Worker。",
          "RepoNPC does not sign in to Cloudflare, store a Cloudflare token, or start cloudflared or Wrangler. Deploy the Worker yourself once.",
        )}
      </p>
      <ol>
        <li>
          {copyFor(
            locale,
            "需要免費 Cloudflare 帳號，以及部署 Worker 的電腦上安裝 Node.js。Workers VPC 目前為公開測試版，依 Cloudflare 文件，測試期間所有 Workers 方案免費；未來可能改變。",
            "You need a free Cloudflare account and Node.js on the computer deploying the Worker. Workers VPC is in open beta and, according to Cloudflare's documentation, free on all Workers plans during the beta; this may change.",
          )}
        </li>
        <li>
          {copyFor(
            locale,
            "在 Cloudflare 儀表板開啟 Workers VPC、建立隧道，在這台電腦執行畫面顯示的安裝指令並保持執行。cloudflared 須為 2025.7.0 以上，隧道使用 QUIC，並允許向外連線 UDP 7844。",
            "Open Workers VPC in the Cloudflare dashboard, create a tunnel, run the install command it shows on this computer, and keep it running. Use cloudflared 2025.7.0 or later and QUIC; allow outbound UDP 7844.",
          )}
        </li>
        <li>
          {zh
            ? adminTemplate(
                locale,
              )`建立 VPC Service，選擇該隧道，主機填 127.0.0.1，HTTP 連接埠填 ${visitorPort}，複製顯示的 Service ID。`
            : `Create a VPC Service, choose that tunnel, enter host 127.0.0.1 and HTTP port ${visitorPort}, and copy the Service ID shown.`}
        </li>
        <li>
          {copyFor(
            locale,
            "建立資料夾，將下列兩個檔案存為 wrangler.jsonc 和 worker.js，替換 Service ID，然後在資料夾執行 npx wrangler deploy。Wrangler 可能要求在瀏覽器登入 Cloudflare，完成後會顯示 https://....workers.dev 網址。",
            "Make a folder and save the two files below as wrangler.jsonc and worker.js. Replace the Service ID placeholder, then run npx wrangler deploy in that folder. Wrangler may ask you to sign in to Cloudflare in a browser; it prints a https://....workers.dev address.",
          )}
        </li>
        <li>
          {copyFor(
            locale,
            "將該網址貼到上方欄位，儲存並啟動。",
            "Paste that address in the field above, Save, and Start.",
          )}
        </li>
      </ol>
      <p>wrangler.jsonc</p>
      <pre>
        <code>{wranglerConfig(visitorPort)}</code>
      </pre>
      <p>worker.js</p>
      <pre>
        <code>{worker}</code>
      </pre>
      <p>
        {copyFor(
          locale,
          "Worker 網址必須與管理頁面及 GitHub Pages 的主機名稱不同。Worker 必須是此連接埠唯一的公開入口；不要再使用 Tailscale Funnel 或 Tunnel 公開主機名稱。停止本機即時聊天不會移除 Worker；請在 Cloudflare 刪除它以關閉。Cloudflare 可能更改畫面名稱，請參考目前的官方指南。",
          "The Worker address must use a different hostname from the admin page and GitHub Pages. Keep this Worker as the only public door to the port; do not also point Tailscale Funnel or a Tunnel hostname at it. Stopping local live chat does not remove the Worker; delete it in Cloudflare to close it. Cloudflare may rename screens; follow its current official guide.",
        )}{" "}
        <a
          href="https://developers.cloudflare.com/workers-vpc/get-started/"
          target="_blank"
          rel="noreferrer noopener"
        >
          {copyFor(
            locale,
            "Workers VPC 官方指南（外部網站）",
            "Workers VPC guide (external site)",
          )}
        </a>
      </p>
    </details>
  );
}
