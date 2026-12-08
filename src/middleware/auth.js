import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config.js';

// Each token carries the admin's token version. Signing out or changing the
// password raises the version, which ends every session signed before it.
export function verifyAdminToken(db, token) {
    if (!token) return null;
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const admin = db.prepare('SELECT id, token_version FROM admins WHERE id = ?').get(decoded.id);
        if (!admin || (decoded.v ?? 0) !== (admin.token_version ?? 0)) return null;
        return admin.id;
    } catch {
        return null;
    }
}

export function buildAuthenticateAdmin(db) {
    return function authenticateAdmin(req, res, next) {
        const token = req.cookies?.admin_token;
        if (!token) return res.status(401).json({ error: 'Unauthorized: No token provided' });
        const adminId = verifyAdminToken(db, token);
        if (!adminId) return res.status(401).json({ error: 'Unauthorized: Invalid token' });
        req.adminId = adminId;
        next();
    };
}

export function generateToken(adminId, version = 0) {
    return jwt.sign({ id: adminId, v: version }, JWT_SECRET, { expiresIn: '1d' });
}
