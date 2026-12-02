import multer from "multer";
import { allowedExtensions } from "../utils/allowedExtentions.js";

import path from "path";
import fs from "fs";
import generateUniqueString from "../utils/generate-Unique-String.js";

/**
 * check the path if not exist create it
 * store in diskStorage
 * filter the file
 * create multer instance
 * return multer instance
 */

const makeFilter = (extensions) => (req, file, cb) => {
  const ext = file.mimetype.split("/")[1];
  if (extensions.includes(ext)) return cb(null, true);
  cb(Object.assign(new Error("Image format is not allowed!"), { cause: 400 }), false);
};

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export const multerMiddleLocal = ({
  extensions = allowedExtensions.images,
  filePath = "general",
}) => {
  const destinationPath = path.resolve(`src/uploads/${filePath}`);
  if (!fs.existsSync(destinationPath)) {
    fs.mkdirSync(destinationPath, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, destinationPath),
    filename: (req, file, cb) => {
      cb(null, generateUniqueString(5) + "-" + file.originalname);
    },
  });

  return multer({
    fileFilter: makeFilter(extensions),
    storage,
    limits: { fileSize: MAX_FILE_SIZE },
  });
};

// Files go to the OS temp dir first, then the controller uploads them to Cloudinary.
export const multerMiddleHost = ({ extensions = allowedExtensions.images } = {}) => {
  const storage = multer.diskStorage({
    filename: (req, file, cb) => {
      cb(null, generateUniqueString(5) + "_" + file.originalname);
    },
  });

  return multer({
    fileFilter: makeFilter(extensions),
    storage,
    limits: { fileSize: MAX_FILE_SIZE },
  });
};
