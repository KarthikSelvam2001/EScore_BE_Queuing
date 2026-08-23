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
    PERMISSION_CREATED: 'Permission created successfully',
    PERMISSION_FETCHED: 'Permission fetched successfully',
    PERMISSIONS_FETCHED: 'Permissions fetched successfully',
    PERMISSION_UPDATED: 'Permission updated successfully',
    PERMISSION_NOT_FOUND: 'Permission not found',
    PERMISSION_EXISTS: 'Permission already exists',
    PERMISSION_DELETED: 'Permission deleted successfully',
    PERMISSIONS_SEEDED: 'Default permissions seeded successfully',

    // Roles
    ROLE_CREATED: 'Role created successfully',
    ROLE_FETCHED: 'Role fetched successfully',
    ROLES_FETCHED: 'Roles fetched successfully',
    ROLE_UPDATED: 'Role updated successfully',
    ROLE_NOT_FOUND: 'Role not found',
    ROLE_CODE_EXISTS: 'Role code already exists',
    ROLE_DELETED: 'Role deleted successfully',
    ROLE_SYSTEM_MODIFY: 'System roles cannot be modified',
    ROLE_SYSTEM_DELETE: 'System roles cannot be deleted',
    PERMISSIONS_ASSIGNED: 'Permissions assigned successfully',

    // Shop
    SHOP_CREATED: 'Shop created successfully',
    SHOP_FETCHED: 'Shop fetched successfully',
    SHOP_FETCHED_ALL: 'Shops fetched successfully',
    SHOP_UPDATED: 'Shop updated successfully',
    ORG_NOT_FOUND: 'Shop not found',
    ORG_CODE_EXISTS: 'Shop code already exists',
    ORG_EMAIL_EXISTS: 'Shop email already registered',
    ORG_DELETED: 'Shop deleted successfully',
    ORG_STATUS_UPDATED: 'Shop status updated successfully',

    // RBAC
    ACCESS_DENIED: 'Access denied',
    UNAUTHORIZED: 'Unauthorized access',
    FORBIDDEN: 'Forbidden',
    NO_ROLE_ASSIGNED: 'Access denied: no role assigned',
    ROLE_INACTIVE: 'Access denied: role not found or inactive',

    // Credit Score
    CREDIT_SCORE_OTP_SENT: 'OTP sent successfully',
    CREDIT_SCORE_OTP_VERIFIED: 'OTP verified successfully',
    CUSTOMER_NOT_FOUND: 'Customer not found',

    // Lend Payments
    PAYMENT_ADDED: 'Payment added successfully',
    PAYMENT_UPDATED: 'Payment updated successfully',
    PAYMENT_DELETED: 'Payment deleted successfully',
    PAYMENT_NOT_FOUND: 'Payment not found',
    PAYMENT_EXCEEDS_BALANCE: 'Payment amount exceeds remaining balance',
    PAYMENT_INVALID_AMOUNT: 'Payment amount must be greater than 0',
    PAYMENT_NO_PENDING: 'No pending payment found. Please call request-otp first.',
    LEND_ALREADY_CLOSED: 'Lend is already closed — no further payments allowed',

    // Lend
    LEND_CREATED: 'Lend created successfully',
    LEND_FETCHED: 'Lend fetched successfully',
    LENDS_FETCHED: 'Lends fetched successfully',
    LEND_UPDATED: 'Lend updated successfully',
    LEND_DELETED: 'Lend deleted successfully',
    LEND_NOT_FOUND: 'Lend not found',
    LEND_OTP_SENT: 'OTP sent to customer mobile',
    LEND_INVOICE_GENERATED: 'Invoice Generated!',
    LEND_NO_PENDING: 'No pending lend found. Please call request-otp first.',
    LEND_CUSTOMER_NEW_REQUIRED: 'Customer not found. Please provide name and aadhaarNumber to register.',
    AADHAAR_PHONE_MISMATCH: 'This Aadhaar number is already linked to a different phone number',
    PHONE_AADHAAR_MISMATCH: 'This phone number is already linked to a different Aadhaar number',

    // User
    USER_CREATED: 'User created successfully',
    USER_FETCHED: 'User fetched successfully',
    USERS_FETCHED: 'Users fetched successfully',
    USER_UPDATED: 'User updated successfully',
    USER_DELETED: 'User deleted successfully',
    USER_ACTIVATED: 'User activated successfully',
    USER_DEACTIVATED: 'User deactivated successfully',
    SETTINGS_UPDATED: 'Settings updated successfully',

    // User Shop
    USER_SHOP_ASSIGNED: 'Shops assigned to user successfully',
    USER_SHOP_FETCHED_BY_USER: 'User shop mappings fetched successfully',
    USER_SHOP_FETCHED_BY_SHOP: 'Shop user mappings fetched successfully',
    USER_SHOP_REMOVED: 'Shop mapping removed successfully',

    // Audit Log
    AUDIT_LOGS_FETCHED: 'Audit logs fetched successfully',
    
    // Dashboard
    DASHBOARD_FETCHED: 'Dashboard fetched successfully',

    // User Overview
    USER_OVERVIEW_FETCHED: 'User overview fetched successfully',

    // Help Queries
    HELP_QUERY_CREATED:  'Help query raised successfully',
    HELP_QUERY_FETCHED:  'Help query fetched successfully',
    HELP_QUERIES_FETCHED: 'Help queries fetched successfully',
    HELP_QUERY_READ:     'Marked as read successfully',
    HELP_QUERY_RESOLVED: 'Help query resolved successfully',
    HELP_QUERY_NOT_FOUND: 'Help query not found',
    HELP_QUERY_RECIPIENTS_FETCHED: 'Recipients fetched successfully',
    HELP_QUERY_UNREAD_COUNT_FETCHED: 'Unread count fetched successfully',
    HELP_QUERY_MESSAGE_REQUIRED: 'Message is required',
    HELP_QUERY_AUTO_RECIPIENTS: 'Recipients are auto-assigned for your role. Do not send recipientRoles.',
    HELP_QUERY_ROLE_REQUIRED: 'Please select at least one recipient role (STAFF or ADMIN) to raise a query',
    HELP_QUERY_INVALID_ROLES: 'Invalid recipientRoles. Allowed values: STAFF, ADMIN',
    HELP_QUERY_NO_SUPERIORS: 'No hierarchy superiors found for the selected roles',
    HELP_QUERY_ALREADY_RESOLVED: 'Help query is already resolved',

    // Rate limit
    RATE_LIMIT: 'Too many requests, please try again later.',

    // Misc
    NO_SETTINGS_PROVIDED: 'No settings provided',
    LEND_CONFIRM_REQUIRED: 'You must confirm the lend terms to proceed',
    LEND_ROLE_FORBIDDEN: 'Lend cannot be created for this mobile number — associated user is not a customer',
    ROUTE_NOT_FOUND: 'Route not found',
    HEALTH_CHECK_FAILED: 'Health check failed',
    ACCOUNT_DEACTIVATED: 'Account is deactivated',
    USER_SHOP_NOT_FOUND: 'Shop mapping not found',
    USER_SHOP_ROLE_INVALID: 'Shop mapping is only allowed for SUPER_ADMIN, ADMIN, STAFF, and SHOP_OWNER roles',
    ROLE_ACTION_INVALID: 'action must be add or remove',

    // Auth Errors
    ACCOUNT_INACTIVE: 'Your account has been deactivated. Please contact support.',
    INVALID_CREDENTIALS: 'Invalid mobile number or password',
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
    ADMIN: 'ADMIN',
    STAFF: 'STAFF',
    SHOP_OWNER: 'SHOP_OWNER',
    USER: 'USER',
  },

  PERMISSIONS: {
    DEFAULTS: [
      // Shop
      { module: 'shop', action: 'create', description: 'Create shop' },
      { module: 'shop', action: 'read', description: 'Read shop' },
      { module: 'shop', action: 'update', description: 'Update shop' },
      { module: 'shop', action: 'delete', description: 'Delete shop' },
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
      // Customer
      { module: 'customer', action: 'create', description: 'Create customer' },
      { module: 'customer', action: 'read', description: 'Read customer' },
      { module: 'customer', action: 'update', description: 'Update customer' },
      { module: 'customer', action: 'delete', description: 'Delete customer' },
      // Dashboard
      { module: 'dashboard', action: 'read', description: 'Read dashboard' },
      // Reports
      { module: 'report', action: 'read', description: 'Read reports' },
      // Audit Log
      { module: 'audit_log', action: 'read', description: 'Read audit logs' },
    ],
  },

  CREDIT_SCORE: {
    BASE_SCORE: 50,
    COMPLETED_BONUS: 5,
    OVERDUE_PENALTY: 10,
    SCORE_LABELS: [
      { min: 81, max: 100, label: 'Excellent' },
      { min: 61, max: 80, label: 'Good' },
      { min: 41, max: 60, label: 'Fair' },
      { min: 21, max: 40, label: 'Poor' },
      { min: 0, max: 20, label: 'Very Poor' },
    ],
    LEND_BREAKDOWN_RANGES: [
      { label: 'Above ₹20,000',          min: 20001, max: Infinity },
      { label: '₹10,001 – ₹20,000',      min: 10001, max: 20000   },
      { label: '₹10,000 and below',      min: 0,     max: 10000   },
    ],
  },

  AUTH: {
    ACCESS_TOKEN_EXPIRY: '1h',
    REFRESH_TOKEN_EXPIRY: '1d',
    BCRYPT_ROUNDS: 12,
    OTP_EXPIRY_MINUTES: 5,
    OTP_LENGTH: 4,
    STATIC_OTP: '1234',
    DEFAULT_PASSWORD: 'Password@123',
    SUPER_ADMIN_PASSWORD: 'SuperAdmin@123',
  },
};
