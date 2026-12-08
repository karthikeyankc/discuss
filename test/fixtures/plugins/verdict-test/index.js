// The verdict follows a word in the comment: SPAM, HOLD, REJECT, THROW, or BAD.
// Tests read what the plugin saw from globalThis, since a plugin may only export hooks.
const record = globalThis.__verdictTest ??= { seen: [], decisions: [] };

export function beforeSave(input) {
    record.seen.push(input);
    const text = input.comment.content;
    if (text.includes('THROW')) throw new Error('check failed');
    if (text.includes('BAD')) return 'not a verdict';
    if (text.includes('REJECT')) return { verdict: 'reject', message: 'No links to that site, please.' };
    if (text.includes('SPAM')) return { verdict: 'spam', reason: 'Looks like spam' };
    if (text.includes('HOLD')) return { verdict: 'pending', reason: 'Wants a look' };
    return { verdict: 'allow' };
}

export function afterModerate(input) {
    record.decisions.push(input);
}
