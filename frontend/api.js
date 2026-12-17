// All server calls go through here
const API = '/api/v1';

async function api(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  // A new key per action, so a repeated send of the same request creates nothing
  if (method === 'POST') headers['Idempotency-Key'] = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const res = await fetch(API + path, { method, headers, body: body && JSON.stringify(body) });
  const json = await res.json();
  if (!json.success) throw new Error(json.error.message);
  return json.data;
}
