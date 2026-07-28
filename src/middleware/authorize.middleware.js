const roleRepository = require('../repositories/role.repository');
const ApiResponse = require('../models/response.model');
const { HTTP_STATUS } = require('../utils/constants');

const authorize = (permissionCode) => {
  return async (req, res, next) => {
    try {
      const user = req.user;

      if (!user?.roleId) {
        return res
          .status(HTTP_STATUS.FORBIDDEN)
          .json(ApiResponse.error('Access denied: no role assigned'));
      }

      const role = await roleRepository.findById(user.roleId);

      if (!role || !role.isActive) {
        return res
          .status(HTTP_STATUS.FORBIDDEN)
          .json(ApiResponse.error('Access denied: role not found or inactive'));
      }

      const hasPermission = role.permissions.some(
        (p) => p.permissionCode === permissionCode
      );

      if (!hasPermission) {
        return res
          .status(HTTP_STATUS.FORBIDDEN)
          .json(ApiResponse.error(`Access denied: missing permission '${permissionCode}'`));
      }

      req.role = role;
      next();
    } catch (error) {
      next(error);
    }
  };
};

module.exports = { authorize };
