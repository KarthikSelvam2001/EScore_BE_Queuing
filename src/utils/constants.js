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
    // General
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

    // Permissions
    PERMISSION_NOT_FOUND: 'Permission not found',
    PERMISSION_EXISTS: 'Permission already exists',
    PERMISSION_DELETED: 'Permission deleted successfully',
    PERMISSIONS_SEEDED: 'Default permissions seeded successfully',

    // Roles
    ROLE_NOT_FOUND: 'Role not found',
    ROLE_CODE_EXISTS: 'Role code already exists',
    ROLE_DELETED: 'Role deleted successfully',
    ROLE_SYSTEM_MODIFY: 'System roles cannot be modified',
    ROLE_SYSTEM_DELETE: 'System roles cannot be deleted',
    PERMISSIONS_ASSIGNED: 'Permissions assigned successfully',

    // Organizations
    ORG_NOT_FOUND: 'Organization not found',
    ORG_CODE_EXISTS: 'Organization code already exists',
    ORG_EMAIL_EXISTS: 'Organization email already registered',
    ORG_DELETED: 'Organization deleted successfully',
    ORG_STATUS_UPDATED: 'Organization status updated successfully',

    // RBAC
    ACCESS_DENIED: 'Access denied',
    NO_ROLE_ASSIGNED: 'Access denied: no role assigned',
    ROLE_INACTIVE: 'Access denied: role not found or inactive',

    // Credit Score
    CREDIT_SCORE_OTP_SENT: 'OTP sent successfully',
    CREDIT_SCORE_OTP_VERIFIED: 'OTP verified successfully',
    CUSTOMER_NOT_FOUND: 'Customer not found',

    // Lend
    LEND_CREATED: 'Lend created successfully',
    LEND_NOT_FOUND: 'Lend not found',
    AADHAAR_PHONE_MISMATCH: 'This Aadhaar number is already linked to a different phone number',
    PHONE_AADHAAR_MISMATCH: 'This phone number is already linked to a different Aadhaar number',

    // User
    SETTINGS_UPDATED: 'Settings updated successfully',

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

  ROLES: {
    SUPER_ADMIN: 'SUPER_ADMIN',
    ORG_ADMIN: 'ORG_ADMIN',
    ADMIN: 'ADMIN',
    SHOP_OWNER: 'SHOP_OWNER',
    USER: 'USER',
  },

  PERMISSIONS: {
    DEFAULTS: [
      // Organization
      { module: 'organization', action: 'create', description: 'Create organization' },
      { module: 'organization', action: 'read', description: 'Read organization' },
      { module: 'organization', action: 'update', description: 'Update organization' },
      { module: 'organization', action: 'delete', description: 'Delete organization' },
      // Users
      { module: 'user', action: 'create', description: 'Create user' },
      { module: 'user', action: 'read', description: 'Read user' },
      { module: 'user', action: 'update', description: 'Update user' },
      { module: 'user', action: 'delete', description: 'Delete user' },
      // Roles
      { module: 'role', action: 'create', description: 'Create role' },
      { module: 'role', action: 'read', description: 'Read role' },
      { module: 'role', action: 'update', description: 'Update role' },
      { module: 'role', action: 'delete', description: 'Delete role' },
      // Permissions
      { module: 'permission', action: 'create', description: 'Create permission' },
      { module: 'permission', action: 'read', description: 'Read permission' },
      { module: 'permission', action: 'update', description: 'Update permission' },
      { module: 'permission', action: 'delete', description: 'Delete permission' },
      // Credit Score
      { module: 'credit_score', action: 'read', description: 'Read credit score' },
      // Lend
      { module: 'lend', action: 'create', description: 'Create lend' },
      { module: 'lend', action: 'read', description: 'Read lend' },
      { module: 'lend', action: 'update', description: 'Update lend' },
      { module: 'lend', action: 'delete', description: 'Delete lend' },
    ],
  },

  CREDIT_SCORE: {
    SCORE_LABELS: [
      { min: 81, max: 100, label: 'Excellent' },
      { min: 61, max: 80, label: 'Good' },
      { min: 41, max: 60, label: 'Fair' },
      { min: 21, max: 40, label: 'Poor' },
      { min: 0, max: 20, label: 'Very Poor' },
    ],
    LEND_BREAKDOWN_RANGES: [
      { label: 'Less than ₹10,000', min: 0, max: 9999 },
      { label: '₹10,000 – ₹50,000', min: 10000, max: 50000 },
      { label: 'Greater than ₹50,000', min: 50001, max: Infinity },
    ],
  },

  AUTH: {
    ACCESS_TOKEN_EXPIRY: '1h',
    REFRESH_TOKEN_EXPIRY: '1d',
    BCRYPT_ROUNDS: 12,
    OTP_EXPIRY_MINUTES: 5,
    OTP_LENGTH: 6,
  },
};
