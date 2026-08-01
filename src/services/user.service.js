const userRepository = require('../repositories/user.repository');
const { MESSAGES } = require('../utils/constants');

class UserService {
  async updateSettings(userId, settings) {
    const update = {};
    for (const [key, value] of Object.entries(settings)) {
      update[`settings.${key}`] = value;
    }
    if (Object.keys(update).length === 0) {
      throw Object.assign(new Error('No settings provided'), { statusCode: 400 });
    }
    if (settings.isDefault === undefined) {
      update['settings.isDefault'] = false;
    }
    const user = await userRepository.updateSettings(userId, update);
    if (!user) throw Object.assign(new Error(MESSAGES.USER_NOT_FOUND), { statusCode: 404 });
    return user.toSafeObject();
  }
}

module.exports = new UserService();
