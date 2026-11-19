export default {
  async fetch(request, env) {
    if (!["GET", "HEAD", "POST", "OPTIONS"].includes(request.method)) {
      return new Response("Method not allowed", { status: 405 });
    }
    const port = env.LOCAL_PORT;
    if (!/^\d+$/.test(port ?? "") || Number(port) < 1 || Number(port) > 65535) {
      return new Response("Invalid local port", { status: 500 });
    }
    const incoming = new URL(request.url);
    const headers = new Headers(request.headers);
    // Replace visitor-supplied identity and credentials at the public boundary.
    const visitor = headers.get("cf-connecting-ip");
    for (const name of [
      "cookie",
      "authorization",
      "x-csrf-token",
      "x-forwarded-for",
      "cf-connecting-ip",
      "x-real-ip",
      "x-reponpc-visitor-ip",
    ]) {
      headers.delete(name);
    }
    if (visitor) headers.set("x-reponpc-visitor-ip", visitor);
    headers.set("host", `127.0.0.1:${port}`);
    const target = `http://127.0.0.1:${port}${incoming.pathname}${incoming.search}`;
    try {
      return await env.VPC_SERVICE.fetch(
        new Request(new Request(target, request), { headers }),
      );
    } catch {
      return new Response("Origin unavailable", { status: 502 });
    }
  },
};
