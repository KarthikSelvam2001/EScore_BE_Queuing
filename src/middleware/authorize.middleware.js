const { authorize } = require('../middleware/authorize.middleware');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS, MESSAGES } = require('../utils/constants');

const authorize = (permissionCode) => {
  return (req, res, next) => {
    const user = req.user;

    if (!user?.roleId) {
      return res.status(HTTP_STATUS.FORBIDDEN).json(ApiResponse.error(MESSAGES.NO_ROLE_ASSIGNED));
    }

    const role = user.roleId; // already populated by authenticateJwt → findById populate

    if (!role.isActive) {
      return res.status(HTTP_STATUS.FORBIDDEN).json(ApiResponse.error(MESSAGES.ROLE_INACTIVE));
    }

    const hasPermission = role.permissions?.some((p) => p.permissionCode === permissionCode);

    if (!hasPermission) {
      return res
        .status(HTTP_STATUS.FORBIDDEN)
        .json(
          ApiResponse.error(`${MESSAGES.ACCESS_DENIED}: missing permission '${permissionCode}'`)
        );
    }

    req.role = role;
    next();
  };
};

module.exports = { authorize };
