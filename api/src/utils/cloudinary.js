import { v2 as cloudinary } from "cloudinary";

// Removing images from Cloudinary is housekeeping: if it fails (no credentials, or demo data that
// was never uploaded) the database delete must still succeed, so these two calls only log.
const quiet = (fn) => async (...args) => {
  try {
    return await fn(...args);
  } catch (error) {
    console.warn("Cloudinary cleanup skipped:", error?.message || error);
  }
};

if (!cloudinary.api.__quiet) {
  cloudinary.api.delete_resources_by_prefix = quiet(cloudinary.api.delete_resources_by_prefix.bind(cloudinary.api));
  cloudinary.api.delete_folder = quiet(cloudinary.api.delete_folder.bind(cloudinary.api));
  cloudinary.api.__quiet = true;
}

const cloudinaryConnection = () => {
  cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.API_KEY,
    api_secret: process.env.API_SECRET,
  });
  return cloudinary;
};

export default cloudinaryConnection;
