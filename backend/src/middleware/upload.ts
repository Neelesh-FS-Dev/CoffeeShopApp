import multer from 'multer';
import { ApiError } from '../utils/ApiError';

/* In-memory storage so we can stream buffers straight to Cloudinary without
 * touching local disk. 5MB cap, images only. */
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(ApiError.badRequest('Only image uploads are allowed'));
  },
});
