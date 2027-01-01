// Starts the real app.js as a child process against a stub model server.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import path from 'node:path';

let upstream, gateway, base, lastRequest;
let reply = { status: 200, content: '' };

const listen = async (server) => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
};

before(async () => {
  upstream = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    lastRequest = { url: req.url, body: body && JSON.parse(body) };
    res.writeHead(reply.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: reply.content }, logprobs: reply.logprobs }] }));
  });
  const upstreamPort = await listen(upstream);

  const probe = createServer();
  const port = await listen(probe);
  await new Promise((r) => probe.close(r));

  base = `http://127.0.0.1:${port}`;
  gateway = spawn(process.execPath, ['app.js'], {
    cwd: path.join(import.meta.dirname, '..'),
    env: {
      ...process.env,
      PORT: String(port),
      LLM_UPSTREAM_URL: `http://127.0.0.1:${upstreamPort}`,
      REQUEST_TIMEOUT_MS: '5_000', // same notation as .env
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (let i = 0; i < 100; i++) {
    if (gateway.exitCode !== null) break;
    try { await fetch(`${base}/health`); return; } catch { await new Promise((r) => setTimeout(r, 50)); }
  }
  throw new Error('gateway did not start');
});

after(() => {
  gateway?.kill();
  upstream?.close();
});

const post = (body) => fetch(`${base}/api/service-call`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});

test('returns the model verdict and forwards the email', async () => {
  const verdict = { is_service_call: true, priority: 'high', reason: 'Awaria' };
  reply = { status: 200, content: JSON.stringify(verdict) };
  const r = await post({ subject: 'Alarm', text: 'Maszyna stoi' });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ...verdict, contact_name: null, contact_phone: null, ai_confidence: null });
  assert.equal(lastRequest.url, '/v1/chat/completions');
  assert.match(lastRequest.body.messages[1].content, /Alarm[\s\S]*Maszyna stoi/);
});

test('forces priority none when it is not a service call', async () => {
  reply = { status: 200, content: '{"is_service_call":false,"priority":"high","reason":"Reklama"}' };
  assert.equal((await (await post({ text: 'Promocja' })).json()).priority, 'none');
});

test('ai_confidence is the probability of the chosen is_service_call value', async () => {
  const top = (...pairs) => pairs.map(([token, p]) => ({ token, logprob: Math.log(p) }));
  const content = ['{"reason":"', 'true', '","is_service', '_call":', ' true', ',"priority":"low"}']
    .map((token) => ({ token, logprob: 0, top_logprobs: [] }));
  content[4].top_logprobs = top([' true', 0.5], ['true', 0.1], [' false', 0.2], ['null', 0.1]);
  reply = { status: 200, content: content.map((t) => t.token).join(''), logprobs: { content } };
  assert.equal((await (await post({ text: 'x' })).json()).ai_confidence, 0.75);
  assert.equal(lastRequest.body.logprobs, true);
});

test('shortens an overlong reason instead of rejecting it', async () => {
  reply = { status: 200, content: JSON.stringify({ is_service_call: true, priority: 'high', reason: 'x'.repeat(500) }) };
  const r = await post({ text: 'Awaria' });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).reason.length, 300);
});

test('returns contact data found in the email and drops invented data', async () => {
  const ask = async (contact_name, contact_phone) => {
    reply = { status: 200, content: JSON.stringify({ is_service_call: true, priority: 'low', reason: 'x', contact_name, contact_phone }) };
    const r = await (await post({ text: 'Zgłoszenie od Jana Kowalskiego, tel. +48 319-170-644' })).json();
    return [r.contact_name, r.contact_phone];
  };
  assert.deepEqual(await ask('Jan Kowalski', '319 170 644'), ['Jan Kowalski', '319 170 644']);
  assert.deepEqual(await ask('Ewa Lis', '600 100 200'), [null, null]);
  assert.deepEqual(await ask(null, 123), [null, null]);
});

test('400 on missing text and on malformed JSON', async () => {
  assert.equal((await post({ subject: 'x' })).status, 400);
  assert.equal((await post('{oops')).status, 400);
});

test('422 when the model returns non-JSON or a wrong shape', async () => {
  for (const content of ['{"is_service_call":tr', '{"foo":1}']) {
    reply = { status: 200, content };
    assert.equal((await post({ text: 'x' })).status, 422);
  }
});

test('502 on upstream error', async () => {
  reply = { status: 500, content: '' };
  assert.equal((await post({ text: 'x' })).status, 502);
});

test('/health, /health/upstream and /v1/models respond; unknown route is 404', async () => {
  reply = { status: 200, content: '' };
  for (const [url, status] of [['/health', 200], ['/health/upstream', 200], ['/v1/models', 200], ['/nope', 404]]) {
    assert.equal((await fetch(base + url)).status, status, url);
  }
});
