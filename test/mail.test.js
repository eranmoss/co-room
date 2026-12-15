import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mailConfigured, sendMail, signedRequest, inviteText } from '../src/mail.js';

const env = { ACS_EMAIL_CONNECTION_STRING: 'endpoint=https://acs.example.communication.azure.com/;accesskey=' + Buffer.from('k'.repeat(32)).toString('base64'), ACS_EMAIL_SENDER: 'DoNotReply@example.azurecomm.net' };

test('mail: configured only with both values; unconfigured send is a clean no', async () => {
  assert.equal(mailConfigured({}), false);
  assert.equal(mailConfigured({ ACS_EMAIL_CONNECTION_STRING: env.ACS_EMAIL_CONNECTION_STRING }), false);
  assert.equal(mailConfigured(env), true);
  assert.deepEqual(await sendMail({ to: 'a@b.c', subject: 's', text: 't' }, {}), { sent: false, reason: 'email not configured' });
});

test('mail: the request is signed the way ACS expects and the body is the email', async () => {
  const now = new Date('2026-09-09T05:00:00Z');
  const r = signedRequest({ endpoint: 'https://acs.example.communication.azure.com', key: Buffer.from('k'.repeat(32)).toString('base64'), sender: env.ACS_EMAIL_SENDER, to: 'guest@example.com', subject: 'Join', text: 'hello', now });
  assert.equal(r.url.href, 'https://acs.example.communication.azure.com/emails:send?api-version=2023-03-31');
  assert.equal(r.headers['x-ms-date'], now.toUTCString());
  assert.equal(r.headers['x-ms-content-sha256'], createHash('sha256').update(r.body).digest('base64'));
  assert.match(r.headers.Authorization, /^HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=[A-Za-z0-9+/=]+$/);
  assert.deepEqual(JSON.parse(r.body), { senderAddress: env.ACS_EMAIL_SENDER, recipients: { to: [{ address: 'guest@example.com' }] }, content: { subject: 'Join', plainText: 'hello' } });
  let seen = null;
  const ok = await sendMail({ to: 'guest@example.com', subject: 'Join', text: 'hello' }, env, async (url, init) => { seen = { url: url.href, init }; return { ok: true, status: 202 }; });
  assert.deepEqual(ok, { sent: true });
  assert.equal(seen.init.method, 'POST');
  const bad = await sendMail({ to: 'guest@example.com', subject: 'Join', text: 'hello' }, env, async () => ({ ok: false, status: 401 }));
  assert.deepEqual(bad, { sent: false, reason: 'acs 401' });
});

test('invite text names the host, the goal and the link', () => {
  const t = inviteText({ hostName: 'Alex', goal: 'Decide v1', link: 'https://x.trycloudflare.com/join?i=abc', publicUrl: 'https://x.trycloudflare.com' });
  assert.match(t, /^Alex invites you/);
  assert.match(t, /Goal: Decide v1/);
  assert.match(t, /join\?i=abc/);
  assert.doesNotMatch(t, /only works on the host/);
  assert.match(inviteText({ hostName: 'Alex', goal: '', link: 'http://127.0.0.1:4400/join?i=abc', publicUrl: null }), /only works on the host/);
});
