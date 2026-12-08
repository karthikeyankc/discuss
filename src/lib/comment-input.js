import { isSingleEmail } from './email-address.js';

export const MAX_NAME_LENGTH = 100;
export const MAX_THREAD_KEY_LENGTH = 512;

// Checks what a visitor sends with a new comment. Returns an error message, or null.
export function checkCommentInput({ name, email, post_url, parent_id }) {
    if (typeof name !== 'string' || !name.trim()) return 'Name, content, and post_url are required';
    if (name.trim().length > MAX_NAME_LENGTH) return `Names can be up to ${MAX_NAME_LENGTH} characters.`;
    if (email !== undefined && email !== null && typeof email !== 'string') return 'Enter one email address, or leave it blank.';
    if (!isSingleEmail((email || '').trim())) return 'Enter one email address, or leave it blank.';
    if (typeof post_url !== 'string' || !post_url) return 'Name, content, and post_url are required';
    // eslint-disable-next-line no-control-regex
    if (post_url.length > MAX_THREAD_KEY_LENGTH || /[\u0000-\u001f\u007f]/.test(post_url)) return 'post_url is not a valid thread key.';
    if (parent_id !== undefined && parent_id !== null && parent_id !== '' && !/^\d+$/.test(String(parent_id))) return 'parent_id must be a comment id.';
    return null;
}
