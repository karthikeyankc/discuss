import nodemailer from 'nodemailer';
import { decrypt } from './encrypt.js';
import { escapeHtml } from './escape-html.js';
import { isSingleEmail } from './email-address.js';
import { threadLink } from './thread-link.js';

const GITHUB_URL = 'https://github.com/KarthikeyanKC/discuss';

function logoSrc() {
    const base = process.env.APP_URL ? process.env.APP_URL.replace(/\/$/, '') : null;
    return base ? `${base}/logo.png` : null;
}

// Replaceable in tests — call _setTransportForTest(fn) to swap the factory.
let _createTransport = (...args) => nodemailer.createTransport(...args);
export function _setTransportForTest(fn) { _createTransport = fn; }

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

// Without SSL/TLS, the connection must still upgrade with STARTTLS, so nobody on
// the way can strip it and read the password. A relay on this machine, or a site
// that ticks "Allow an unencrypted connection", is the exception.
export function transportOptions(domain) {
    const host = decrypt(domain.smtp_host);
    const user = decrypt(domain.smtp_user);
    const pass = decrypt(domain.smtp_pass);
    if (!host) return null;
    const secure = !!domain.smtp_secure;
    return {
        host,
        port: domain.smtp_port || 587,
        secure,
        requireTLS: !secure && !LOCAL_HOSTS.has(host.toLowerCase()) && !domain.smtp_allow_insecure,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 10_000,
        auth: user && pass ? { user, pass } : undefined,
    };
}

function buildTransport(domain) {
    const options = transportOptions(domain);
    return options ? _createTransport(options) : null;
}

// Who an email comes from. Most providers use an email address as the SMTP
// username, but Resend's is "resend" and Postmark's is an API token, so a site
// can name the address to send from. Without one, the username is used if it's
// an address. Returns an address object nodemailer can't misread, or null.
export function senderFor(domain) {
    const address = (decrypt(domain.smtp_from_address) || '').trim() || (decrypt(domain.smtp_user) || '').trim();
    if (!isSingleEmail(address) || !address) return null;
    const name = (decrypt(domain.smtp_from) || '').trim();
    return name ? { name, address } : { address };
}

const warned = new Set();
function warnNoSender(domain) {
    if (warned.has(domain.id)) return;
    warned.add(domain.id);
    console.warn(`[mail] ${domain.domain} has no From address, and its SMTP username isn't an email address, so no email was sent. Set the From address under Notifications.`);
}

// Escaped for HTML. The thread key comes from the page, so the link is checked
// to stay on the site.
function fullPostUrl(domain, postUrl) {
    return escapeHtml(threadLink(domain, postUrl));
}

// Limits on how much mail one site can send, counted in memory. A restart resets them.
export const OWNER_EMAILS_PER_HOUR = 20;
export const COMMENTER_EMAILS_PER_DAY = 5;
const counters = new Map();

function withinLimit(key, limit, windowMs) {
    const now = Date.now();
    const entry = counters.get(key);
    if (!entry || now - entry.start >= windowMs) {
        counters.set(key, { start: now, count: 1 });
        return true;
    }
    if (entry.count >= limit) return false;
    entry.count++;
    return true;
}

export function _resetMailLimitsForTest() { counters.clear(); }

function emailFooter(domain, { isCommenter = false } = {}) {
    const reason = isCommenter
        ? `You're receiving this because you commented on ${escapeHtml(domain.site_name)}.`
        : `You're receiving this because notifications are enabled for ${escapeHtml(domain.site_name)}.`;
    return `
  <div style="padding:1rem 1.75rem;border-top:1px solid #e2e8f0;font-size:0.75rem;color:#94a3b8">
    <p style="margin:0 0 0.25rem">${reason}</p>
    <p style="margin:0">Powered by <a href="${GITHUB_URL}" style="color:#94a3b8" target="_blank">Discuss</a>.</p>
  </div>`;
}

function commentEmailHtml({ domain, comment, isReply }) {
    const postUrl  = fullPostUrl(domain, comment.post_url);
    const appUrl   = process.env.APP_URL ? process.env.APP_URL.replace(/\/$/, '') : null;
    const dashLink = appUrl
        ? `<a href="${appUrl}/admin" style="display:inline-block;padding:0.5rem 1.25rem;background:#2563eb;color:#fff;font-size:0.875rem;font-weight:600;border-radius:6px;text-decoration:none" target="_blank">View in dashboard</a>`
        : `<a href="${postUrl}" style="display:inline-block;padding:0.5rem 1.25rem;background:#2563eb;color:#fff;font-size:0.875rem;font-weight:600;border-radius:6px;text-decoration:none" target="_blank">View post</a>`;

    return `<!DOCTYPE html><html><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;background:#f8fafc;margin:0;padding:2rem">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">
  <div style="background:#f8fafc;padding:1.25rem 1.75rem;border-bottom:1px solid #e2e8f0">
    ${logoSrc() ? `<img src="${logoSrc()}" alt="Discuss" style="height:28px;width:auto;display:inline-block">` : `<span style="color:#1e40af;font-size:1rem;font-weight:700">Discuss</span>`}
  </div>
  <div style="padding:1.75rem">
    <h2 style="margin:0 0 0.25rem;font-size:1.0625rem;color:#0f172a">
      ${isReply ? 'New reply to your comment' : 'New comment'} on <em>${escapeHtml(domain.site_name)}</em>
    </h2>
    <p style="margin:0 0 1.25rem;font-size:0.875rem;color:#64748b">
      <a href="${postUrl}" style="color:#64748b;text-decoration:none">${postUrl}</a>
    </p>
    <div style="border-left:3px solid #e2e8f0;padding:0.75rem 1rem;margin-bottom:1.25rem;background:#f8fafc;border-radius:0 6px 6px 0">
      <p style="margin:0 0 0.375rem;font-size:0.8125rem;font-weight:600;color:#0f172a">${escapeHtml(comment.name)}</p>
      <div style="font-size:0.9375rem;color:#334155;line-height:1.6">${comment.content}</div>
    </div>
    <p style="margin:0;font-size:0.875rem">${dashLink}</p>
  </div>
  ${emailFooter(domain)}
</div>
</body></html>`;
}

export async function sendCommentNotification(domain, comment, { isReply = false } = {}) {
    const transport = buildTransport(domain);
    if (!transport) return;

    const from = senderFor(domain);
    if (!from) return warnNoSender(domain);
    const to   = decrypt(domain.notify_email);
    if (!to) return;
    if (!withinLimit(`owner:${domain.id}`, OWNER_EMAILS_PER_HOUR, 3600_000)) {
        console.warn(`[mail] ${domain.domain} reached ${OWNER_EMAILS_PER_HOUR} notifications this hour. The rest wait in the dashboard.`);
        return;
    }

    const subject = isReply
        ? `New reply on ${domain.site_name}`
        : `New comment on ${domain.site_name}`;

    await transport.sendMail({ from, to, subject, html: commentEmailHtml({ domain, comment, isReply }) });
}

export function previewEmailHtml(domain, type) {
    const fakeDomain = { ...domain, domain: domain.domain || 'example.com' };
    if (type === 'reply-to-admin') {
        return commentEmailHtml({
            domain: fakeDomain,
            comment: { name: 'Jane Smith', content: '<p>This is a sample reply to your comment.</p>', post_url: '/hello-world' },
            isReply: true,
        });
    }
    if (type === 'reply-to-commenter') {
        return buildReplyToCommenterHtml(fakeDomain, { post_url: '/hello-world' });
    }
    // default: new comment
    return commentEmailHtml({
        domain: fakeDomain,
        comment: { name: 'Jane Smith', content: '<p>This is a sample comment on your post.</p>', post_url: '/hello-world' },
        isReply: false,
    });
}

// The email a commenter gets when someone replies. The address was typed by
// whoever posted the comment and never confirmed, so the email carries nothing a
// visitor wrote: no names and no comment text, only the site and a link to the thread.
function buildReplyToCommenterHtml(domain, parentComment) {
    const postUrl = fullPostUrl(domain, parentComment.post_url);
    return `<!DOCTYPE html><html><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;background:#f8fafc;margin:0;padding:2rem">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">
  <div style="background:#f8fafc;padding:1.25rem 1.75rem;border-bottom:1px solid #e2e8f0">
    ${logoSrc() ? `<img src="${logoSrc()}" alt="Discuss" style="height:28px;width:auto;display:inline-block">` : `<span style="color:#1e40af;font-size:1rem;font-weight:700">Discuss</span>`}
  </div>
  <div style="padding:1.75rem">
    <h2 style="margin:0 0 0.75rem;font-size:1.0625rem;color:#0f172a">
      Someone replied to your comment on <em>${escapeHtml(domain.site_name)}</em>
    </h2>
    <p style="margin:0 0 1.25rem;font-size:0.9375rem;color:#334155;line-height:1.6">Open the thread to read the reply.</p>
    <a href="${postUrl}" style="display:inline-block;padding:0.5rem 1.25rem;background:#2563eb;color:#fff;font-size:0.875rem;font-weight:600;border-radius:6px;text-decoration:none" target="_blank">Continue the conversation</a>
  </div>
  ${emailFooter(domain, { isCommenter: true })}
</div>
</body></html>`;
}

// Emails a commenter that someone replied. Skipped when the site turned these
// off, when the stored address isn't one plain address, and after
// COMMENTER_EMAILS_PER_DAY to the same address.
export async function sendReplyNotification(domain, parentComment) {
    if (domain.notify_commenters === 0) return;
    const to = (parentComment.email || '').trim();
    if (!to || !isSingleEmail(to)) return;
    const transport = buildTransport(domain);
    if (!transport) return;
    const from = senderFor(domain);
    if (!from) return warnNoSender(domain);
    if (!withinLimit(`commenter:${domain.id}:${to.toLowerCase()}`, COMMENTER_EMAILS_PER_DAY, 86_400_000)) return;

    await transport.sendMail({
        from,
        to: { address: to },
        subject: `Someone replied to your comment on ${domain.site_name}`,
        html: buildReplyToCommenterHtml(domain, parentComment),
    });
}

export async function sendTestEmail(domain) {
    const transport = buildTransport(domain);
    if (!transport) throw new Error('SMTP not configured');

    const from = senderFor(domain);
    if (!from) throw new Error('Fill in the From address. Your SMTP username isn\'t an email address, so Discuss can\'t send from it.');
    const to   = decrypt(domain.notify_email);
    if (!to) throw new Error('Notification email not set');

    await transport.sendMail({
        from,
        to,
        subject: `Test email from Discuss for ${domain.site_name}`,
        html: `<!DOCTYPE html><html><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;background:#f8fafc;margin:0;padding:2rem">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">
  <div style="background:#f8fafc;padding:1.25rem 1.75rem;border-bottom:1px solid #e2e8f0">
    ${logoSrc() ? `<img src="${logoSrc()}" alt="Discuss" style="height:28px;width:auto;display:inline-block">` : `<span style="color:#1e40af;font-size:1rem;font-weight:700">Discuss</span>`}
  </div>
  <div style="padding:1.75rem">
    <p style="font-size:1rem;color:#0f172a;margin:0 0 0.5rem">Your email notifications are set up for <strong>${escapeHtml(domain.site_name)}</strong>.</p>
    <p style="font-size:0.875rem;color:#64748b;margin:0">You will receive alerts at this address when new comments are posted.</p>
  </div>
  ${emailFooter(domain)}
</div>
</body></html>`,
    });
}
