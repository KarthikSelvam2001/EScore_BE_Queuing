const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { randomUUID } = require('crypto');

const UPLOAD_ROOT = path.join(__dirname, '../../uploads');

const FOLDERS = {
  profilePhoto: 'profiles',
  shopLogo: 'shop-logos',
  gstBillFile: 'gst-bills',
};

const ALLOWED_IMAGE = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', 'image/svg+xml'];
const ALLOWED_GST   = [...ALLOWED_IMAGE, 'application/pdf'];

// Ensure upload directories exist
Object.values(FOLDERS).forEach((folder) => {
  const dir = path.join(UPLOAD_ROOT, folder);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const folder = FOLDERS[file.fieldname] || 'misc';
    cb(null, path.join(UPLOAD_ROOT, folder));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${randomUUID()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const isImageField = ['profilePhoto', 'shopLogo'].includes(file.fieldname);
  const allowed = isImageField ? ALLOWED_IMAGE : ALLOWED_GST;
  if (allowed.includes(file.mimetype)) return cb(null, true);
  const msg = isImageField
    ? 'Only PNG, JPG, WEBP, GIF, BMP, SVG allowed'
    : 'Only PDF, PNG, JPG, WEBP allowed for GST bill';
  cb(Object.assign(new Error(msg), { statusCode: 400 }));
};

const limits = (fieldname) => ({
  fileSize: ['profilePhoto', 'shopLogo'].includes(fieldname) ? 50 * 1024 : 500 * 1024,
});

// Per-route upload instances
const uploadProfilePhoto = multer({ storage, fileFilter, limits: limits('profilePhoto') }).single('profilePhoto');
const uploadLogo = multer({ storage, fileFilter, limits: limits('shopLogo') }).single('shopLogo');
const uploadGstBill = multer({ storage, fileFilter, limits: limits('gstBillFile') }).single('gstBillFile');

const FILE_LABELS = {
  profilePhoto: { label: 'Profile photo', maxSize: '50 KB'  },
  shopLogo:     { label: 'Shop logo',     maxSize: '50 KB'  },
  gstBillFile:  { label: 'GST bill',      maxSize: '500 KB' },
};

// Wrap multer to forward errors to Express error handler
const wrap = (multerFn, fieldname) => (req, res, next) => {
  multerFn(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      const info = FILE_LABELS[fieldname] || { label: 'File', maxSize: 'allowed limit' };
      err.message = `${info.label} size must not exceed ${info.maxSize}`;
    }
    err.statusCode = err.statusCode || 400;
    next(err);
  });
};

const deleteUploadedFile = (req) => {
  if (req.file?.path) {
    fs.unlink(req.file.path, () => {});
  }
};

module.exports = {
  uploadProfilePhoto: wrap(uploadProfilePhoto, 'profilePhoto'),
  uploadLogo:         wrap(uploadLogo,         'shopLogo'),
  uploadGstBill:      wrap(uploadGstBill,      'gstBillFile'),
  deleteUploadedFile,
  UPLOAD_ROOT,
};
