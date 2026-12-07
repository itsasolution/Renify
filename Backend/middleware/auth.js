const jwt = require('jsonwebtoken');
const userModel = require('../models/user.model');

/**
 * Middleware: verifyToken
 * Reads the JWT from the Authorization header (Bearer <token>)
 * or falls back to the "token" cookie.
 * Attaches the decoded payload to req.user on success.
 */
const verifyToken = (req, res, next) => {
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
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired token.' });
    }
};

/**
 * Middleware: requireAdmin
 * Must run after verifyToken. Confirms the authenticated user has role === 'admin'.
 */
const requireAdmin = async (req, res, next) => {
    try {
        if (!req.user || !req.user.email) {
            return res.status(401).json({ message: 'Authentication required.' });
        }

        const adminUser = await userModel.findOne({ email: req.user.email }).select('_id email role');
        if (!adminUser || adminUser.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
        }

        req.adminUser = adminUser;
        next();
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

module.exports = { verifyToken, requireAdmin };
