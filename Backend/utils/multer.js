const multer = require("multer");

// Memory storage: file buffers are handled in controllers / route handlers
// and uploaded directly to Firebase Storage — no disk writes needed.
const upload = multer({
    storage: multer.memoryStorage()
});

module.exports = upload;
