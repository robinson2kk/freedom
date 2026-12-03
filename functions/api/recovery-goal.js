import { json, currentUser, secureHeaders } from "./_lib.js";

const FOCI = new Set(["pornography", "smoking", "alcohol", "gambling", "gaming", "digital"]);

export async function onRequestGet({ request, env }) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Please sign in." }, 401);
  const row = await env.DB.prepare(
    "SELECT focus, goal, updated_at FROM user_recovery_goals WHERE user_id = ?"
  ).bind(user.id).first();
  return json({ goal: row ? { focus: row.focus, goal: row.goal, updated_at: row.updated_at } : null });
}

export async function onRequestPut({ request, env }) {
  if (!secureHeaders(request)) return json({ error: "Request origin could not be verified." }, 403);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Please sign in." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid goal details." }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Invalid goal details." }, 400);
  const focus = typeof body.focus === "string" ? body.focus : "";
  const goal = typeof body.goal === "string" ? body.goal.trim() : "";
  if (!FOCI.has(focus)) return json({ error: "Choose a valid recovery focus." }, 400);
  if (goal.length > 140) return json({ error: "Keep your goal to 140 characters or fewer." }, 400);
  await env.DB.prepare(
    "INSERT INTO user_recovery_goals (user_id, focus, goal, updated_at) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(user_id) DO UPDATE SET focus = excluded.focus, goal = excluded.goal, updated_at = datetime('now')"
  ).bind(user.id, focus, goal).run();
  const saved = await env.DB.prepare(
    "SELECT focus, goal, updated_at FROM user_recovery_goals WHERE user_id = ?"
  ).bind(user.id).first();
  return json({ ok: true, goal: saved });
}
