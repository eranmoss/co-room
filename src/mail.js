import { createHash, createHmac } from 'node:crypto';

// Outbound email via Azure Communication Services, with HMAC-SHA256 request signing; no SDK.
// Config: ACS_EMAIL_CONNECTION_STRING and ACS_EMAIL_SENDER.
export function mailConfigured(env = process.env) {
  return !!(acsParts(env) && env.ACS_EMAIL_SENDER);
}

function acsParts(env) {
  const cs = env.ACS_EMAIL_CONNECTION_STRING;
  if (!cs) return null;
  const endpoint = /endpoint=([^;]+)/i.exec(cs)?.[1]?.replace(/\/$/, '');
  const key = /accesskey=([^;]+)/i.exec(cs)?.[1];
  return endpoint && key ? { endpoint, key } : null;
}

export function signedRequest({ endpoint, key, sender, to, subject, text, now = new Date() }) {
  const url = new URL(`${endpoint}/emails:send?api-version=2023-03-31`);
  const body = JSON.stringify({ senderAddress: sender, recipients: { to: [{ address: to }] }, content: { subject, plainText: text } });
  const date = now.toUTCString();
  const contentHash = createHash('sha256').update(body).digest('base64');
  const stringToSign = `POST\n${url.pathname}${url.search}\n${date};${url.host};${contentHash}`;
  const signature = createHmac('sha256', Buffer.from(key, 'base64')).update(stringToSign, 'utf8').digest('base64');
  return {
    url,
    body,
    headers: {
      'content-type': 'application/json',
      'x-ms-date': date,
      'x-ms-content-sha256': contentHash,
      Authorization: `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${signature}`,
    },
  };
}

export async function sendMail({ to, subject, text }, env = process.env, fetchImpl = fetch) {
  const parts = acsParts(env);
  const sender = env.ACS_EMAIL_SENDER;
  if (!parts || !sender) return { sent: false, reason: 'email not configured' };
  const req = signedRequest({ ...parts, sender, to, subject, text });
  const res = await fetchImpl(req.url, { method: 'POST', headers: req.headers, body: req.body, signal: AbortSignal.timeout(15000) });
  if (!res.ok) return { sent: false, reason: `acs ${res.status}` };
  return { sent: true };
}

export function inviteText({ hostName, goal, link, publicUrl }) {
  return `${hostName} invites you to a co-work room.

Goal: ${goal || '(to be set in the room)'}

This link is yours. Open it, pick a display name, and ${hostName} will let you in:
${link}
${publicUrl ? '' : '\n(This address only works on the host\'s network.)\n'}
The facilitator in the room is an agent. It detects what the group agrees on and proposes it back as decision cards; people confirm, the agent never votes.`;
}
