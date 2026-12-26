import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

export const uploadVideoAndThumbnail = multer({
  storage,
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024, // 2GB max video size
  },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'video') {
      if (file.mimetype.startsWith('video/')) return cb(null, true);
      return cb(new Error('Only video files are allowed for the video field.'));
    }
    if (file.fieldname === 'thumbnail') {
      if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
        return cb(null, true);
      }
      return cb(new Error('Thumbnail must be JPEG, PNG, or WEBP.'));
    }
    cb(null, true);
  },
}).fields([
  { name: 'video', maxCount: 1 },
  { name: 'thumbnail', maxCount: 1 },
]);

export const uploadThumbnailOnly = multer({
  storage,
  limits: {
    fileSize: 2 * 1024 * 1024, // YouTube thumbnail max is 2MB
  },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(null, true);
    }
    cb(new Error('Thumbnail must be JPEG, PNG, or WEBP (max 2MB).'));
  },
}).single('thumbnail');

export const uploadMotionImages = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB per image/PNG
  },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'].includes(file.mimetype)) {
      return cb(null, true);
    }
    cb(new Error('Attached graphics must be PNG, JPEG, WEBP, or SVG.'));
  },
}).array('images', 6);

export const uploadCsvMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
}).single('file');
