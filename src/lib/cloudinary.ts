import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import type { UploadApiResponse } from "cloudinary";

type ReturnVideo = {
  publicId: string;
  format: string;
};

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary credentials are not configured.");
  }
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
}

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME
    && process.env.CLOUDINARY_API_KEY
    && process.env.CLOUDINARY_API_SECRET,
  );
}

export async function uploadReturnVideo(buffer: Buffer): Promise<ReturnVideo> {
  configureCloudinary();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: "video",
        type: "authenticated",
        asset_folder: "coastal/returns",
        public_id: randomUUID(),
        overwrite: false,
        unique_filename: false,
        headers: "X-Robots-Tag: noindex",
      },
      (error, result: UploadApiResponse | undefined) => {
        if (error) {
          reject(error);
          return;
        }
        if (!result) {
          reject(new Error("Cloudinary returned no upload result."));
          return;
        }
        resolve({ publicId: result.public_id, format: result.format });
      },
    );
    stream.end(buffer);
  });
}

export function getReturnVideoDownloadUrl(publicId: string, format: string) {
  configureCloudinary();
  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: "video",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 10 * 60,
    attachment: false,
  });
}

export async function deleteReturnVideo(publicId: string) {
  configureCloudinary();
  await cloudinary.uploader.destroy(publicId, {
    resource_type: "video",
    type: "authenticated",
    invalidate: true,
  });
}
