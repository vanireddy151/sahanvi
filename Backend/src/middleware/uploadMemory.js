const multer = require("multer");

const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      cb(Object.assign(new Error("Only image uploads are allowed."), { status: 400 }));
      return;
    }

    cb(null, true);
  }
});

module.exports = uploadMemory;
