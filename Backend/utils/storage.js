const bucket = require('./firebase');

/**
 * Deletes an uploaded public object from Firebase Storage by its storage.googleapis.com URL.
 * Swallows missing-object errors so database deletion is not blocked by stale URLs.
 */
async function deleteImageByUrl(publicUrl) {
    if (!bucket || !publicUrl || typeof publicUrl !== 'string') {
        return;
    }

    const prefix = `https://storage.googleapis.com/${bucket.name}/`;
    if (!publicUrl.startsWith(prefix)) {
        return;
    }

    const filePath = publicUrl.slice(prefix.length);
    if (!filePath) {
        return;
    }

    try {
        await bucket.file(filePath).delete();
    } catch (err) {
        console.warn(`Failed to delete Firebase object (${filePath}):`, err.message);
    }
}

module.exports = { deleteImageByUrl };
