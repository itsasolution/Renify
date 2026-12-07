const admin = require('firebase-admin');

let bucket = null;

if (process.env.FIREBASE_CREDENTIALS) {
    if (!admin.apps.length) {
        const firebaseCredentials = JSON.parse(process.env.FIREBASE_CREDENTIALS);
        admin.initializeApp({
            credential: admin.credential.cert(firebaseCredentials),
            storageBucket: 'gs://renify-bd804.appspot.com',
        });
    }
    bucket = admin.storage().bucket();
} else {
    console.warn('FIREBASE_CREDENTIALS is not set; Firebase Storage uploads/deletions are disabled.');
}

module.exports = bucket;
