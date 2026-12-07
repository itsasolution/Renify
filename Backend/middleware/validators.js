const { body, validationResult } = require('express-validator');

/**
 * Collects express-validator errors and responds with 400 if invalid.
 */
const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            message: errors.array()[0].msg,
            errors: errors.array(),
        });
    }
    return next();
};

/**
 * Returns a new object containing only keys present in source and listed in allowedKeys.
 */
const pickAllowedFields = (source, allowedKeys) => {
    const picked = {};
    if (!source || typeof source !== 'object') {
        return picked;
    }
    for (const key of allowedKeys) {
        if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
            picked[key] = source[key];
        }
    }
    return picked;
};

const validateUserSignup = [
    body('username').trim().notEmpty().withMessage('Username is required'),
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    handleValidationErrors,
];

const validateProviderSignup = [
    body('username').trim().notEmpty().withMessage('Username is required'),
    body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('address').trim().notEmpty().withMessage('Address is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    handleValidationErrors,
];

const validateLogin = [
    body('credential').trim().notEmpty().withMessage('Username or email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    handleValidationErrors,
];

const validateVehicleUpdate = [
    body('rentPerDay').optional().isFloat({ gt: 0 }).withMessage('rentPerDay must be a positive number'),
    body('rentPerHour').optional().isFloat({ gt: 0 }).withMessage('rentPerHour must be a positive number'),
    body('availability').optional().isBoolean().withMessage('availability must be boolean'),
    handleValidationErrors,
];

const validateReview = [
    body('rating').isFloat({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    handleValidationErrors,
];

const validateBooking = [
    body('id').trim().notEmpty().withMessage('Vehicle ID is required'),
    body('startDate').notEmpty().withMessage('Start date is required'),
    body('endDate').notEmpty().withMessage('End date is required'),
    body('cost').optional().isFloat({ min: 0 }).withMessage('Cost must be a non-negative number'),
    handleValidationErrors,
];

module.exports = {
    handleValidationErrors,
    pickAllowedFields,
    validateUserSignup,
    validateProviderSignup,
    validateLogin,
    validateVehicleUpdate,
    validateReview,
    validateBooking,
};
