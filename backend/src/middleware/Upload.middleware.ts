import multer, { type FileFilterCallback } from "multer";
import path from "path";
import fs from "fs";
import type { Request } from "express";

export const UPLOAD_ROOT = path.join(process.cwd(), "upload");

interface UploaderOptions {
  folder: string;
  allowedTypes: string[];
  maxSizeMB?: number;
}

export const createUploader = ({
  folder,
  allowedTypes,
  maxSizeMB = 5,
}: UploaderOptions) => {
  const destination = path.join(UPLOAD_ROOT, folder);
  fs.mkdirSync(destination, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destination),
    filename: (_req, file, cb) => {
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${file.fieldname}-${unique}${ext}`);
    },
  });

  const fileFilter = (
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback,
  ) => {
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Allowed: ${allowedTypes.join(", ")}`));
    }
  };

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: maxSizeMB * 1024 * 1024 },
  });
};

export const uploadVenueImage = createUploader({
  folder: "venues",
  allowedTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  maxSizeMB: 5,
});

export const uploadEventImage = createUploader({
  folder: "events",
  allowedTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  maxSizeMB: 5,
});
