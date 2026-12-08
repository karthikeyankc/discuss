// A commenter's email has to be one plain address. The mailer reads a string
// with commas, semicolons, or angle brackets as a list of recipients, so
// anything shaped like a list is refused.
export function isSingleEmail(value) {
    if (value === '' || value === null || value === undefined) return true;
    if (typeof value !== 'string' || value.length > 254) return false;
    if (/[\s<>"'(),;:[\]\\]/.test(value)) return false;
    const at = value.indexOf('@');
    return at > 0 && at === value.lastIndexOf('@') && at < value.length - 1 && !value.endsWith('.');
}
