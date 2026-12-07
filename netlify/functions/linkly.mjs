import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

const json = (o, status = 200) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const same = (a, b) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export default async (req) => {
  const store = getStore({ name: "linkly", consistency: "strong" });

  if (req.method === "GET") {
    const data = await store.get("data", { type: "json" });
    return json({ data: data || null });
  }

  if (req.method === "POST") {
    const pw = Netlify.env.get("ADMIN_PASSWORD");
    if (!pw) return json({ error: "ADMIN_PASSWORD belum diatur di Netlify." }, 500);
    if (!same(req.headers.get("x-admin-password") || "", pw)) return json({ error: "Sandi salah." }, 401);

    let body;
    try { body = await req.json(); } catch { return json({ error: "Data tidak valid." }, 400); }
    if (body.check) return json({ ok: true });
    if (!body.data || typeof body.data !== "object") return json({ error: "Data kosong." }, 400);

    const raw = JSON.stringify(body.data);
    if (raw.length > 5_000_000) return json({ error: "Data terlalu besar (maks 5 MB)." }, 413);
    await store.set("data", raw);
    return json({ ok: true });
  }

  return json({ error: "Method tidak didukung." }, 405);
};

export const config = { path: "/api/linkly" };
