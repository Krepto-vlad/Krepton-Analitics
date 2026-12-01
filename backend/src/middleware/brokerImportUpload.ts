import multer from 'multer';
import {
  IMPORT_MAX_FILE_SIZE_BYTES,
  IMPORT_PDF_UNSUPPORTED_MESSAGE,
  IMPORT_UNSUPPORTED_FILE_TYPE_MESSAGE,
} from '../constants.js';
import { AppError } from './errorHandler.js';

const XLSX_MIME_TYPES = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
]);

const CSV_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'text/plain',
  'application/octet-stream',
  'application/vnd.ms-excel',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fileSize: IMPORT_MAX_FILE_SIZE_BYTES,
  },
  fileFilter: (_request, file, callback) => {
    const normalizedName = file.originalname.toLowerCase();

    if (normalizedName.endsWith('.pdf')) {
      callback(new AppError(400, IMPORT_PDF_UNSUPPORTED_MESSAGE));
      return;
    }

    const isXlsx = normalizedName.endsWith('.xlsx') && XLSX_MIME_TYPES.has(file.mimetype);
    const isCsv = normalizedName.endsWith('.csv') && CSV_MIME_TYPES.has(file.mimetype);

    if (!isXlsx && !isCsv) {
      callback(new AppError(400, IMPORT_UNSUPPORTED_FILE_TYPE_MESSAGE));
      return;
    }

    callback(null, true);
  },
});

export const brokerImportUploadMiddleware = upload.single('file');
