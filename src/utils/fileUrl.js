const config = require('../config/env.config');

/**
 * Converts a stored relative path like /uploads/profiles/uuid.jpg
 * into a full URL like https://api.example.com/uploads/profiles/uuid.jpg
 */
const fileUrl = (relativePath) => {
  if (!relativePath) return null;
  if (relativePath.startsWith('http://') || relativePath.startsWith('https://')) return relativePath;
  const base = config.APP_URL.replace(/\/$/, '');
  return `${base}${relativePath}`;
};

module.exports = { fileUrl };
