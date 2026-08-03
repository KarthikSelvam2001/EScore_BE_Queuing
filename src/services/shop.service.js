const shopRepository = require('../repositories/shop.repository');
const { MESSAGES } = require('../utils/constants');

class ShopService {
  async getAll() {
    return shopRepository.findAll();
  }

  async getById(id) {
    const shop = await shopRepository.findById(id);
    if (!shop) {
      const error = new Error(MESSAGES.ORG_NOT_FOUND);
      error.statusCode = 404;
      throw error;
    }
    return shop;
  }

  async create(data) {
    return shopRepository.create(data);
  }

  async update(id, data) {
    await this.getById(id);
    return shopRepository.updateById(id, data);
  }

  async remove(id) {
    await this.getById(id);
    return shopRepository.softDeleteById(id);
  }

  async updateStatus(id, status) {
    await this.getById(id);
    return shopRepository.updateStatus(id, status);
  }
}

module.exports = new ShopService();
