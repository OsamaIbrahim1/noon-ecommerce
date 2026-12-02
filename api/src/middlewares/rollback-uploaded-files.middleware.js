import cloudinaryConnection from "../utils/cloudinary.js";

// Runs after an error response: removes files already uploaded to Cloudinary for this request.
export const rollbackUploadedFiles = async (req, res, next) => {
  try {
    if (req.folder) {
      await cloudinaryConnection().api.delete_resources_by_prefix(req.folder);
      await cloudinaryConnection().api.delete_folder(req.folder);
    }
  } catch (err) {
    console.error("rollbackUploadedFiles failed:", err.message);
  }
  next();
};
