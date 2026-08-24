const auditLogRepository = require('../repositories/auditLog.repository');

class AuditLogService {
  log({ userId, action, module, oldData = null, newData = null, ipAddress = null }) {
    // Fire-and-forget — never block the request or throw
    auditLogRepository.create({ userId, action, module, oldData, newData, ipAddress }).catch(() => {});
  }

  async getAll(filters) {
    const [logs, total] = await auditLogRepository.findAll(filters);
    const page = parseInt(filters.page) || 1;
    const limit = parseInt(filters.limit) || 20;

    return {
      logs,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  getByUser(userId) {
    return auditLogRepository.findByUser(userId);
  }
}

module.exports = new AuditLogService();
