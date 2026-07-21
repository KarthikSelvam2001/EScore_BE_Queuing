module.exports = {
  HTTP_STATUS: {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    TOO_MANY_REQUESTS: 429,
    INTERNAL_ERROR: 500,
  },

  MESSAGES: {
    // Channel
    SUCCESS: 'Channel created successfully',
    UNAUTHORIZED: 'API key is required',
    FORBIDDEN: 'Invalid API key',
    RATE_LIMIT: 'Too many requests, please try again later',
    CHANNEL_EXISTS: 'Channel with this name already exists',
    INVALID_EMAILS: 'Some emails could not be found in workspace',
    SERVER_ERROR: 'Internal server error',

    // Auth
    REGISTER_SUCCESS: 'User registered successfully',
    LOGIN_SUCCESS: 'Login successfully',
    LOGOUT_SUCCESS: 'Logged out successfully',
    TOKEN_REFRESHED: 'Access token refreshed',
    OTP_SENT: 'OTP sent successfully',
    OTP_VERIFIED: 'OTP verified successfully',
    PASSWORD_RESET_SUCCESS: 'Password reset successfully',
    TOKEN_VALID: 'Token is valid',

    // Auth Errors
    INVALID_CREDENTIALS: 'Invalid username/mobile or password',
    USER_NOT_FOUND: 'User not found',
    DUPLICATE_USERNAME: 'Username already taken',
    DUPLICATE_MOBILE: 'Mobile number already registered',
    DUPLICATE_EMAIL: 'Email already registered',
    INVALID_TOKEN: 'Invalid or expired token',
    INVALID_REFRESH_TOKEN: 'Invalid or expired refresh token',
    INVALID_OTP: 'Invalid or expired OTP',
    OTP_EXPIRED: 'OTP has expired',
    OLD_PASSWORD_INCORRECT: 'Old password is incorrect',
    SAME_PASSWORD: 'New password must be different from old password',
    CHANGE_PASSWORD_SUCCESS: 'Password changed successfully',
    TOKEN_REQUIRED: 'Access token is required',
  },

  CHANNEL_DEFAULTS: {
    MAX_NAME_LENGTH: 80,
    MAX_DESCRIPTION_LENGTH: 250,
  },

  AUTH: {
    ACCESS_TOKEN_EXPIRY: '15m',
    REFRESH_TOKEN_EXPIRY: '1d',
    BCRYPT_ROUNDS: 12,
    OTP_EXPIRY_MINUTES: 5,
    OTP_LENGTH: 6,
  },
};
