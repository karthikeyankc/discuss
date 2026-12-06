if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
    console.error('FATAL: JWT_SECRET environment variable is not set. Refusing to start in production.');
    process.exit(1);
}

export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-insecure-secret-change-in-production';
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
