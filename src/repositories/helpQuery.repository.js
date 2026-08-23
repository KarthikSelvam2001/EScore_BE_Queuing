const HelpQuery = require('../models/helpQuery.model');
const { parsePagination, buildPaginationMeta } = require('../utils/paginate');

const _populate = (q) =>
  q.populate({ path: 'raisedBy', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } })
   .populate({ path: 'recipients.userId', select: 'name mobileNumbers roleId', populate: { path: 'roleId', select: 'roleName roleCode' } });

class HelpQueryRepository {
  async _generateQueryId() {
    const last = await HelpQuery.findOne({ queryId: { $exists: true, $ne: null } })
      .sort({ createdAt: -1 })
      .select('queryId');
    if (!last?.queryId) return 'QRY000001';
    const num = parseInt(last.queryId.replace('QRY', ''), 10);
    return `QRY${String(num + 1).padStart(6, '0')}`;
  }

  async create(data) {
    const queryId = await this._generateQueryId();
    return HelpQuery.create({ ...data, queryId });
  }

  findById(id) {
    return _populate(HelpQuery.findById(id));
  }

  async findAll(filter = {}, query = {}) {
    const { page, limit, skip } = parsePagination(query);
    const [docs, total] = await Promise.all([
      _populate(HelpQuery.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)),
      HelpQuery.countDocuments(filter),
    ]);
    return { docs, pagination: buildPaginationMeta(total, page, limit, docs.length) };
  }

  // Mark a specific recipient as read
  markRecipientRead(queryId, userId) {
    return HelpQuery.findOneAndUpdate(
      { _id: queryId, 'recipients.userId': userId, 'recipients.readAt': null },
      { $set: { 'recipients.$.readAt': new Date() } },
      { new: true }
    );
  }

  // Mark super admin read
  markSuperAdminRead(queryId) {
    return HelpQuery.findOneAndUpdate(
      { _id: queryId, superAdminRead: null },
      { $set: { superAdminRead: new Date() } },
      { new: true }
    );
  }

  markResolved(queryId) {
    return HelpQuery.findOneAndUpdate(
      { _id: queryId },
      { $set: { isResolved: true, resolvedAt: new Date() } },
      { new: true }
    );
  }

  // Count unread queries for a user (as recipient)
  countUnread(userId) {
    return HelpQuery.countDocuments({
      'recipients.userId': userId,
      'recipients.readAt': null,
    });
  }

  // Count unread for super admin
  countUnreadSuperAdmin() {
    return HelpQuery.countDocuments({ superAdminRead: null });
  }
}

module.exports = new HelpQueryRepository();
