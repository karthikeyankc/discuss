const DEV_SECRET = 'dev-only-insecure-secret-change-in-production';
// Values that are public in this repository, so anyone could sign a token with them.
const KNOWN_SECRETS = new Set([DEV_SECRET, 'change-me-to-a-long-random-string']);

// Problems that stop Discuss from starting. A missing or weak JWT_SECRET is only
// allowed when NODE_ENV says development or test, since anyone who knows the
// secret can sign in as any admin.
export function checkSecrets(env) {
    const problems = [];
    const devOrTest = env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
    const secret = env.JWT_SECRET;
    if (!devOrTest) {
        if (!secret) problems.push('JWT_SECRET is not set.');
        else if (KNOWN_SECRETS.has(secret)) problems.push('JWT_SECRET is still the example value. Generate a new one.');
        else if (secret.length < 32) problems.push('JWT_SECRET must be at least 32 characters.');
    }
    const key = env.ENCRYPTION_KEY;
    if (key && !/^[0-9a-f]{64}$/i.test(key)) problems.push('ENCRYPTION_KEY must be 64 hexadecimal characters (32 bytes).');
    return problems;
}

const secretProblems = checkSecrets(process.env);
if (secretProblems.length) {
    for (const problem of secretProblems) console.error(`FATAL: ${problem}`);
    console.error(`Generate a secret with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`);
    process.exit(1);
}

export const JWT_SECRET = process.env.JWT_SECRET || DEV_SECRET;
export const PORT = parseInt(process.env.PORT, 10) || 3000;
export const HOST = process.env.HOST || '127.0.0.1';
export const NODE_ENV = process.env.NODE_ENV || 'development';
export const APP_URL = process.env.APP_URL || null;

// Express's 'trust proxy' setting. 'loopback' trusts a proxy on this machine
// only. Set a number of hops, a list of addresses, or 'false' for other setups.
export function parseTrustProxy(value) {
    if (value === undefined || value === '') return 'loopback';
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (/^\d+$/.test(value)) return parseInt(value, 10);
    return value;
}
export const TRUST_PROXY = parseTrustProxy(process.env.TRUST_PROXY);
