// Phone alert for new quote requests, sent through ntfy (ntfy.sh).
// The quote form calls this alongside Formspree; Formspree still emails every request.
// Set NTFY_TOPIC in Vercel and subscribe to the same topic in the free ntfy app.
// The topic name is the only secret, so keep it long and random.

const hits = new Map();
const clean = (v, max) => String(v ?? "").trim().slice(0, max);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const topic = process.env.NTFY_TOPIC?.trim();
  if (!topic) return res.status(503).json({ error: "not configured" });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0] || "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 5) return res.status(429).json({ error: "too many" });
  hits.set(ip, [...recent, now]);

  let body = req.body ?? {};
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  if (body.company) return res.json({ ok: true }); // spam trap

  const f = {
    name: clean(body.name, 120),
    phone: clean(body.phone, 40),
    email: clean(body.email, 200),
    type: clean(body.type, 80),
    service: clean(body.service, 80),
    date: clean(body.date, 40),
    zip: clean(body.zip, 40),
    message: clean(body.message, 1500),
  };
  if (!f.name || !f.phone) return res.status(400).json({ error: "name and phone required" });

  const tel = f.phone.replace(/[^\d+]/g, "");
  const actions = [];
  if (tel.length >= 7) {
    actions.push({ action: "view", label: "Call", url: `tel:${tel}`, clear: false });
    actions.push({ action: "view", label: "Text", url: `sms:${tel}`, clear: false });
  }
  if (f.email) actions.push({ action: "view", label: "Email", url: `mailto:${f.email}`, clear: false });

  const lines = [
    `From: ${f.name}`,
    `Phone: ${f.phone}`,
    f.email && `Email: ${f.email}`,
    f.type && `Vehicle / property: ${f.type}`,
    f.date && `Preferred date: ${f.date}`,
    f.zip && `Area / ZIP: ${f.zip}`,
    f.message && `\n${f.message}`,
  ].filter(Boolean);

  try {
    const r = await fetch("https://ntfy.sh/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic,
        title: `New quote: ${f.service || "service not chosen"}`,
        message: lines.join("\n"),
        tags: ["oncoming_automobile"],
        priority: 5,
        actions: actions.slice(0, 3),
      }),
    });
    if (!r.ok) throw new Error(`ntfy ${r.status}: ${await r.text()}`);
    res.json({ ok: true });
  } catch (err) {
    console.error("[notify]", err);
    res.status(502).json({ error: "alert failed" });
  }
}
