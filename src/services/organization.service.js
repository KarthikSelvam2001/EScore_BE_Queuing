const organizationRepository = require('../repositories/organization.repository');

class OrganizationService {
  async getAll() {
    return organizationRepository.findAll();
  }

  async getById(id) {
    const organization = await organizationRepository.findById(id);
    if (!organization) {
      const error = new Error('Organization not found');
      error.statusCode = 404;
      throw error;
    }
    return organization;
  }

  async create(data) {
    const [existingCode, existingEmail] = await Promise.all([
      organizationRepository.findByCode(data.code),
      organizationRepository.findByEmail(data.email),
    ]);

    if (existingCode) {
      const error = new Error('Organization code already exists');
      error.statusCode = 409;
      throw error;
    }

    if (existingEmail) {
      const error = new Error('Organization email already registered');
      error.statusCode = 409;
      throw error;
    }

    return organizationRepository.create(data);
  }

  async update(id, data) {
    await this.getById(id);

    if (data.code) {
      const existing = await organizationRepository.findByCode(data.code);
      if (existing && existing._id.toString() !== id) {
        const error = new Error('Organization code already exists');
        error.statusCode = 409;
        throw error;
      }
    }

    if (data.email) {
      const existing = await organizationRepository.findByEmail(data.email);
      if (existing && existing._id.toString() !== id) {
        const error = new Error('Organization email already registered');
        error.statusCode = 409;
        throw error;
      }
    }

    return organizationRepository.updateById(id, data);
  }

  async remove(id) {
    await this.getById(id);
    return organizationRepository.softDeleteById(id);
  }

  async updateStatus(id, status) {
    await this.getById(id);
    return organizationRepository.updateStatus(id, status);
  }
}

module.exports = new OrganizationService();
