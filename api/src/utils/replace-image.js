import fs from "node:fs/promises";
import generateUniqueString from "./generate-Unique-String.js";
import cloudinaryConnection from "./cloudinary.js";

const MAX_LOCAL_BYTES = 1024 * 1024;
const isLocalId = (publicId = "") => /^(seed|local)\//.test(publicId);
export const mainFolder = () => process.env.MAIN_FOLDER || "noon";

// Replaces doc.Image with the uploaded file and removes the old file from Cloudinary.
// With Cloudinary credentials the file goes to `folder` there. Without them (local development only)
// it is stored in the document as a data URI (max 1 MB). The caller saves the document.
export const replaceDocImage = async ({ doc, file, folder }) => {
  try {
    if (!file) throw Object.assign(new Error("Image is required", { cause: 400 }));

    const old = doc.Image?.public_id;
    const useCloudinary = Boolean(process.env.CLOUD_NAME && process.env.API_KEY && process.env.API_SECRET);

    if (useCloudinary) {
      const { secure_url, public_id } = await cloudinaryConnection().uploader.upload(file.path, { folder });
      doc.Image = { secure_url, public_id };
    } else {
      if (process.env.NODE_ENV === "production") {
        throw new Error("Image storage is not configured (set the Cloudinary variables)", { cause: 503 });
      }
      if (file.size > MAX_LOCAL_BYTES) {
        throw new Error("Without Cloudinary, images must be 1 MB or smaller", { cause: 400 });
      }
      const bytes = await fs.readFile(file.path);
      doc.Image = {
        secure_url: `data:${file.mimetype};base64,${bytes.toString("base64")}`,
        public_id: `local/${generateUniqueString(8)}`,
      };
    }

    // The old file is garbage once the new one is stored; failing to delete it must not fail the request.
    return async () => {
      if (!old || isLocalId(old) || old === doc.Image.public_id) return;
      try {
        await cloudinaryConnection().uploader.destroy(old);
      } catch (err) {
        console.warn("Cloudinary cleanup skipped:", err?.message || err);
      }
    };
  } finally {
    if (file?.path) await fs.unlink(file.path).catch(() => {});
  }
};
