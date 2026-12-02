const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_EXTENSIONS = /^\.(jpeg|jpg|png|webp|mp4|mov|webm|pdf)$/;
const ALLOWED_MIMETYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'application/pdf',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(String(file.originalname || '')).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.test(ext) ? ext : '';
    const baseName = path.basename(String(file.originalname || 'file'), ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'file';
    const rand = crypto.randomBytes(6).toString('hex');
    cb(null, `${Date.now()}_${rand}_${baseName}${safeExt}`);
  },
});

const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB for short room videos and verification docs
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(String(file.originalname || '')).toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.test(ext) || (mime && !ALLOWED_MIMETYPES.has(mime))) {
      return cb(new Error('Only images (jpg/png/webp), videos (mp4/mov/webm), and PDF documents are allowed'));
    }
    cb(null, true);
  },
});

module.exports = { uploadMiddleware, uploadDir };
