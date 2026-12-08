// 儲存一位受試者的資料（可重複呼叫，後者覆蓋前者；同一個 sid 只有一筆）
import { getStore } from "@netlify/blobs";
const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const clean = (s, n) => String(s || "").replace(/[^\w-]/g, "").slice(0, n);

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const raw = await req.text();
    if (raw.length > 200000) return json({ error: "too large" }, 413);
    const d = JSON.parse(raw);
    const sid = clean(d.sid, 64);
    const batch = clean(d.batch || "main", 20) || "main";
    if (!sid || !/^[LP]-[HN]$/.test(String(d.cond))) return json({ error: "bad" }, 400);
    const rec = {
      sid, batch, model: d.model === "groq" ? "groq" : "gemini", cond: d.cond, type: d.cond[0], brand: d.cond[2],
      status: d.status === "complete" ? "complete" : "partial",
      startedAt: Number(d.startedAt) || null,
      savedAt: Date.now(),
      durSec: Number(d.durSec) || null,
      answers: d.answers && typeof d.answers === "object" ? d.answers : {},
      demo: d.demo && typeof d.demo === "object" ? d.demo : {},
      picks: Array.isArray(d.picks) ? d.picks.slice(0, 10) : [],
      action: d.action || null,
      openText: String(d.openText || "").slice(0, 600),
      msgs: Array.isArray(d.msgs) ? d.msgs.slice(0, 40) : [],
      log: Array.isArray(d.log) ? d.log.slice(0, 200) : [],
    };
    const store = getStore({ name: "exp", consistency: "strong" });
    const key = `resp/${batch}/${sid}`;
    const old = await store.get(key, { type: "json" });
    if (old && old.status === "complete" && rec.status !== "complete") return json({ ok: true, kept: true });
    await store.setJSON(key, rec);
    if (rec.status === "complete") await store.set(`done/${batch}/${sid}`, "1");
    return json({ ok: true });
  } catch (e) {
    return json({ error: "save" }, 500);
  }
};
