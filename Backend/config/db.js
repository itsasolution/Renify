const mongoose = require('mongoose');

const connectDB = async () => {
    const mongoUrl = process.env.mongoUrl;

    if (!mongoUrl) {
        console.error('FATAL: mongoUrl environment variable is not set.');
        process.exit(1);
    }

    try {
        await mongoose.connect(mongoUrl);
        console.log('DB connection success');
    } catch (err) {
        console.error('DB connection error:', err.message);
        process.exit(1); // Exit so the process manager (PM2 / Vercel) can restart
    }
};

module.exports = connectDB;
