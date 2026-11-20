import { copyFor } from "../../i18n/adminChrome";
import type { AdminLocale } from "./AdminWorkspace";

const TUNNEL_DOCS = "https://developers.cloudflare.com/tunnel/";

/**
 * Plain steps for connecting live chat through a Cloudflare Tunnel (ADR-100).
 * RepoNPC never reads, stores or runs anything of Cloudflare's: the owner sets
 * up the tunnel once in Cloudflare and RepoNPC only listens on this computer.
 */
export function CloudflareGuide({
  locale,
  visitorPort,
}: {
  locale: AdminLocale;
  /** The local visitor port as currently set, or a placeholder while unknown. */
  visitorPort: string;
}) {
  const local = `http://127.0.0.1:${visitorPort}`;
  return (
    <details className="visitor-gateway__commands">
      <summary>Cloudflare Tunnel</summary>
      <p>
        {copyFor(
          locale,
          "請自行在 Cloudflare 完成這些步驟。RepoNPC 不會登入 Cloudflare、不會讀取或保存隧道密鑰，也不會啟動 cloudflared。",
          "Do these steps yourself in Cloudflare. RepoNPC does not sign in to Cloudflare, read or store a tunnel token, or start cloudflared.",
        )}
      </p>
      <ol>
        <li>
          {copyFor(
            locale,
            "在 Cloudflare 建立一條隧道（Tunnel）。需要 Cloudflare 帳號，以及一個由 Cloudflare 管理 DNS 的網域；RepoNPC 不會替你申請或購買網域。",
            "Create a tunnel in Cloudflare. You need a Cloudflare account and a domain whose DNS is managed by Cloudflare. RepoNPC does not register or buy a domain for you.",
          )}
        </li>
        <li>
          {copyFor(
            locale,
            "照 Cloudflare 畫面的指示，在這台電腦安裝 cloudflared 並讓它在背景執行（畫面會給你一行安裝指令）。",
            "Follow Cloudflare's screen to install cloudflared on this computer and keep it running in the background. The screen gives you one install command.",
          )}
        </li>
        <li>
          {copyFor(
            locale,
            "在這條隧道加一個公開主機名稱（例如 chat.你的網域），服務類型選 HTTP，網址填這台電腦的訪客連接埠：",
            "Add a public hostname to the tunnel (for example chat.your-domain). Choose the HTTP service type and enter this computer's visitor port:",
          )}
          <pre>
            <code>{local}</code>
          </pre>
        </li>
        <li>
          {copyFor(
            locale,
            "把公開網址（https:// 開頭、不含路徑）貼到上方的「Cloudflare 公開網址」，按「儲存」，再按「啟動」。",
            "Paste the public address (it starts with https:// and has no path) into Cloudflare public URL above, then select Save and Start.",
          )}
        </li>
      </ol>
      <p>
        {copyFor(
          locale,
          "這個主機名稱不可以和管理頁或 GitHub Pages 的主機名稱相同。",
          "This hostname must differ from the admin page's and the GitHub Pages hostnames.",
        )}
      </p>
      <p>
        {copyFor(
          locale,
          "選了 Cloudflare 後，RepoNPC 會採用 Cloudflare 隧道附上的訪客位址，讓每位訪客各有每日上限。所以請讓 Cloudflare 隧道成為這個連接埠唯一的對外入口：不要同時用 Tailscale Funnel 指向它。RepoNPC 在這個選項下也不會幫你開啟 Funnel。",
          "With Cloudflare chosen, RepoNPC uses the visitor address that the Cloudflare tunnel adds, so each visitor gets their own daily limit. Keep the Cloudflare tunnel as the only public way to this port: do not also point Tailscale Funnel at it. RepoNPC will not turn Funnel on for you while Cloudflare is chosen.",
        )}
      </p>
      <p>
        {copyFor(
          locale,
          "停止本機即時聊天不會關閉隧道。要完全關閉，請在 Cloudflare 刪除公開主機名稱，或停止 cloudflared。Cloudflare 的畫面名稱可能改變，請以官方說明為準。",
          "Stopping local live chat does not close the tunnel. To close it completely, delete the public hostname in Cloudflare or stop cloudflared. Cloudflare may rename its screens, so follow its current official guide.",
        )}{" "}
        <a href={TUNNEL_DOCS} target="_blank" rel="noreferrer noopener">
          {copyFor(
            locale,
            "Cloudflare Tunnel 官方說明（外部網站）",
            "Cloudflare Tunnel guide (external site)",
          )}
        </a>
      </p>
    </details>
  );
}
