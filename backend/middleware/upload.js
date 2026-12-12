import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const isCsv = file.originalname.toLowerCase().endsWith(".csv") ||
      file.mimetype === "text/csv" || file.mimetype === "application/vnd.ms-excel";
    cb(isCsv ? null : new Error("Only CSV files are allowed"), isCsv);
  }
});

export default upload;
