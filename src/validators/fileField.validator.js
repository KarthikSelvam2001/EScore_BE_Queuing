const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', 'image/svg+xml'];
const ALLOWED_FILE_TYPES  = [...ALLOWED_IMAGE_TYPES, 'application/pdf'];

const IMAGE_MAX_BYTES = 50  * 1024;        // 50 KB  — profile photos, logos
const FILE_MAX_BYTES  = 5   * 1024 * 1024; // 5 MB   — GST bill (PDF or image)

const _validate = (value, allowedTypes, maxBytes, label) => {
  if (!value) return true;
  if (!value.startsWith('data:')) return true; // plain URL/path — skip

  const match = value.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error('Invalid file format');

  const [, mime, base64Data] = match;

  if (!allowedTypes.includes(mime))
    throw new Error(`Only ${label} files are allowed`);

  const sizeBytes = Buffer.byteLength(base64Data, 'base64');
  if (sizeBytes > maxBytes)
    throw new Error(`File size must not exceed ${Math.round(maxBytes / 1024)} KB`);

  return true;
};

/** profilePhoto, logo — images only, max 50 KB */
const validateImageField = (value) =>
  _validate(value, ALLOWED_IMAGE_TYPES, IMAGE_MAX_BYTES, 'PNG, JPG, JPEG, WEBP, GIF, BMP, SVG');

/** gstBillFile — PDF or image, max 5 MB */
const validateFileField = (value) =>
  _validate(value, ALLOWED_FILE_TYPES, FILE_MAX_BYTES, 'PDF, PNG, JPG, JPEG, WEBP');

module.exports = { validateImageField, validateFileField };
