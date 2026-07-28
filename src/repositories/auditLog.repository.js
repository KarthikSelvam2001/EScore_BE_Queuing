const AuditLog = require('../models/auditLog.model');

class AuditLogRepository {
  create(data) {
    const log = new AuditLog(data);
    return log.save();
  }

  findAll({ userId, module, action, from, to, page = 1, limit = 20 } = {}) {
    const filter = {};

    if (userId) filter.userId = userId;
    if (module) filter.module = module.toLowerCase();
    if (action) filter.action = action;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const skip = (page - 1) * limit;

    return Promise.all([
      AuditLog.find(filter)
        .populate('userId', 'name email username')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      AuditLog.countDocuments(filter),
    ]);
  }

  findByUser(userId) {
    return AuditLog.find({ userId }).sort({ createdAt: -1 });
  }
}

module.exports = new AuditLogRepository();
