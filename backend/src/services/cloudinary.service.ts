import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config';
import { logger } from '../config/logger';

let configured = false;
function ensureConfigured(): boolean {
  if (configured) return true;
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    logger.warn('[cloudinary] credentials not set - uploads will be skipped');
    return false;
  }
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
  configured = true;
  return true;
}

/* Uploads an in-memory buffer (from multer memoryStorage) to Cloudinary and
 * returns the secure URL. In dev without credentials it returns a placeholder. */
export async function uploadImage(buffer: Buffer, folder = 'coffeeshop'): Promise<string> {
  if (!ensureConfigured()) {
    return `https://via.placeholder.com/600x400?text=Image+Upload+Disabled`;
  }
  return new Promise<string>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error || !result) return reject(error || new Error('Upload failed'));
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}

export async function deleteImage(publicIdOrUrl: string): Promise<void> {
  if (!ensureConfigured()) return;
  try {
    // Allow passing a full URL - extract the public id.
    const match = publicIdOrUrl.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z]+$/);
    const publicId = match ? match[1] : publicIdOrUrl;
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    logger.warn('[cloudinary] delete failed', (err as Error).message);
  }
}
