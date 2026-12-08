// Akismet spam checks for Discuss. API reference: https://akismet.com/developers/

const API = 'https://rest.akismet.com/1.1';
const USER_AGENT = 'Discuss | discuss-akismet/1.0.0';
const THANKS = 'Thanks for making the web a better place.';

// The fields Akismet wants for a comment. Submissions repeat the fields of the
// original check, so Akismet can match them.
function fields({ comment, request = {}, isEdit = false }, ctx) {
    const f = {
        api_key: ctx.settings.apiKey,
        blog: `https://${ctx.site.domain}`,
        user_ip: request.ip,
        user_agent: request.userAgent,
        referrer: request.referrer,
        permalink: comment.permalink,
        comment_type: comment.parentId ? 'reply' : 'comment',
        comment_author: comment.name,
        comment_author_email: comment.email,
        comment_content: comment.content,
        blog_charset: 'UTF-8',
    };
    if (isEdit) f.recheck_reason = 'edit';
    if (ctx.settings.testMode) f.is_test = '1';
    return new URLSearchParams(Object.entries(f).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

async function call(ctx, method, body) {
    const res = await ctx.http(`${API}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': USER_AGENT },
        body,
    });
    return { res, text: (await res.text()).trim() };
}

function failure(method, res, text) {
    const help = res.headers.get('x-akismet-debug-help');
    return new Error(`${method} answered ${res.status} "${text.slice(0, 80)}"${help ? `. ${help}` : ''}`);
}

export async function beforeSave(input, ctx) {
    const { res, text } = await call(ctx, 'comment-check', fields(input, ctx));
    if (text === 'false') return { verdict: 'allow' };
    if (text === 'true') {
        const blatant = res.headers.get('x-akismet-pro-tip') === 'discard';
        return { verdict: 'spam', reason: blatant ? 'Akismet: blatant spam' : 'Akismet flagged this as spam' };
    }
    // An unknown answer, often a bad key. The comment is held for review.
    throw failure('comment-check', res, text);
}

// Tells Akismet when a moderator disagrees with it: spam it missed, or a
// comment it wrongly called spam.
export async function afterModerate(input, ctx) {
    const method = { spam: 'submit-spam', 'not-spam': 'submit-ham' }[input.action];
    if (!method) return;
    if (!input.request?.ip) {
        ctx.log.info(`skipped ${method} for comment ${input.comment.id}, which has no request details to send`);
        return;
    }
    const { res, text } = await call(ctx, method, fields(input, ctx));
    if (text !== THANKS) throw failure(method, res, text);
}
