// Runs after an error response: deletes the document created earlier in the same request.
export const rollbackSavedDocuments = async (req, res, next) => {
  try {
    if (req.savedDocuments) {
      const { model, _id } = req.savedDocuments;
      await model.findByIdAndDelete(_id);
    }
  } catch (err) {
    console.error("rollbackSavedDocuments failed:", err.message);
  }
};
