const jwt = require('jsonwebtoken');
const userModel = require('../models/user.model');
const providerModel = require('../models/provider.model');

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
};

/**
 * Signs a 7-day JWT containing id, email, and role.
 */
const createToken = (doc, defaultRole = 'user') => {
    const id = doc?._id ? doc._id.toString() : undefined;
    const email = doc?.email;
    const role = doc?.role || defaultRole;
    return jwt.sign({ id, email, role }, process.env.SECRET_KEY, { expiresIn: '7d' });
};

/**
 * Middleware: verifyToken
 * Reads the JWT from Authorization header (Bearer <token>) or the "token" cookie.
 * Attaches normalized { id, email, role } to req.user.
 */
const verifyToken = async (req, res, next) => {
    let token;

    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    }

    if (!token && req.cookies && req.cookies.token) {
        token = req.cookies.token;
    }

    if (!token) {
        return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.SECRET_KEY);

        // Support legacy tokens that only carried { email }
        if (!decoded.id || !decoded.role) {
            const user = await userModel.findOne({ email: decoded.email }).select('_id email role');
            if (user) {
                req.user = { id: user._id.toString(), email: user.email, role: user.role || 'user' };
                return next();
            }

            const provider = await providerModel.findOne({ email: decoded.email }).select('_id email role');
            if (provider) {
                req.user = { id: provider._id.toString(), email: provider.email, role: provider.role || 'provider' };
                return next();
            }

            return res.status(401).json({ message: 'Invalid or expired token.' });
        }

        req.user = { id: decoded.id, email: decoded.email, role: decoded.role };
        return next();
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired token.' });
    }
};

/**
 * Middleware factory: requireRole
 * Ensures req.user.role matches one of the allowed roles.
 */
const requireRole = (...allowedRoles) => (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
        return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
    }
    return next();
};

/**
 * Middleware factory: requireSelfOrAdmin
 * Ensures the caller owns the route parameter ID (with optional role restriction) or is an admin.
 */
const requireSelfOrAdmin = (paramName = 'uid', allowedRoles = null) => (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Authentication required.' });
    }
    if (req.user.role === 'admin') {
        return next();
    }
    if (allowedRoles && !allowedRoles.includes(req.user.role)) {
        return res.status(403).json({ message: 'Access denied.' });
    }
    if (req.user.id !== req.params[paramName]) {
        return res.status(403).json({ message: 'Access denied. You do not own this resource.' });
    }
    return next();
};

/**
 * Middleware: requireAdmin
 * Must run after verifyToken. Confirms the authenticated user has role === 'admin'.
 */
const requireAdmin = async (req, res, next) => {
    try {
        if (!req.user || (!req.user.id && !req.user.email)) {
            return res.status(401).json({ message: 'Authentication required.' });
        }

        const adminUser = req.user.id
            ? await userModel.findById(req.user.id).select('_id email role')
            : await userModel.findOne({ email: req.user.email }).select('_id email role');

        if (!adminUser || adminUser.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
        }

        req.adminUser = adminUser;
        next();
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

module.exports = {
    createToken,
    cookieOptions,
    verifyToken,
    requireRole,
    requireSelfOrAdmin,
    requireAdmin,
};
