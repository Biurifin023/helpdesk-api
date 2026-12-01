import fs from "node:fs";
import path from "node:path";
import multer from "multer";

function createAvatarUploader(folderName) {
  const destination = path.resolve("uploads", folderName);
  fs.mkdirSync(destination, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, destination);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
      const safeExt = [".jpg", ".jpeg", ".png", ".webp"].includes(ext)
        ? ext
        : ".jpg";
      cb(null, `${req.params.id}-${Date.now()}${safeExt}`);
    },
  });

  function fileFilter(_req, file, cb) {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("Envie apenas imagens JPG, PNG ou WEBP"));
    }
    return cb(null, true);
  }

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: 2 * 1024 * 1024 },
  }).single("avatar");
}

export const uploadTechnicianAvatar = createAvatarUploader("technicians");
export const uploadClientAvatar = createAvatarUploader("clients");

export function handleUploadError(error, _req, res, next) {
  if (!error) return next();

  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "Imagem deve ter no máximo 2MB" });
    }
    return res.status(400).json({ message: "Erro no upload da imagem" });
  }

  if (error.message?.includes("imagens")) {
    return res.status(400).json({ message: error.message });
  }

  return next(error);
}
