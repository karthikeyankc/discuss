import crypto from 'crypto';

// A Gravatar address for an email. `d=404` makes Gravatar answer 404 when the
// email has no picture, so the widget falls back to the commenter's initial.
export function getGravatarUrl(email) {
    const hash = crypto.createHash('md5').update((email || '').trim().toLowerCase()).digest('hex');
    return `https://www.gravatar.com/avatar/${hash}?d=404`;
}
