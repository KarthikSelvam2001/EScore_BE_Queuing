const helpQueryRepository = require('../repositories/helpQuery.repository');
const userRepository = require('../repositories/user.repository');
const { ROLES, MESSAGES } = require('../utils/constants');

// ── Walk up the creator chain, stop before SUPER_ADMIN ───────────────────────
const _creatorChain = async (user) => {
  const chain = [];
  let current = user;
  while (current?.createdBy) {
    const parentId = current.createdBy._id?.toString() ?? current.createdBy.toString();
    const parent = await userRepository.findById(parentId);
    if (!parent || parent.roleId?.roleCode === ROLES.SUPER_ADMIN) break;
    chain.push(parent);
    current = parent;
  }
  return chain;
};

// ── Build auto recipients based on role ──────────────────────────────────────
// Returns { autoRecipients: [...userDocs], requiresSelection: bool, availableForSelection: [...userDocs] }

const _resolveRecipientConfig = async (requestingUser) => {
  const roleCode = requestingUser.roleId?.roleCode;

  // USER → auto: SHOP_OWNER + STAFF + ADMIN up the chain + SUPER_ADMIN
  if (roleCode === ROLES.USER) {
    const chain = await _creatorChain(requestingUser);
    return { autoRecipients: chain, requiresSelection: false, availableForSelection: [] };
  }

  // ADMIN → auto: SUPER_ADMIN only (no selection)
  if (roleCode === ROLES.ADMIN) {
    return { autoRecipients: [], requiresSelection: false, availableForSelection: [] };
  }

  // STAFF → auto: their ADMIN creator + SUPER_ADMIN (no selection)
  if (roleCode === ROLES.STAFF) {
    const chain = await _creatorChain(requestingUser);
    // chain[0] = direct creator (ADMIN), that's all we need
    const adminCreator = chain.filter((u) => u.roleId?.roleCode === ROLES.ADMIN);
    return { autoRecipients: adminCreator, requiresSelection: false, availableForSelection: [] };
  }

  // SHOP_OWNER → auto: SUPER_ADMIN only; must select at least 1 role from STAFF/ADMIN above
  if (roleCode === ROLES.SHOP_OWNER) {
    const chain = await _creatorChain(requestingUser);
    return { autoRecipients: [], requiresSelection: true, availableForSelection: chain };
  }

  return { autoRecipients: [], requiresSelection: false, availableForSelection: [] };
};

// ── Service ───────────────────────────────────────────────────────────────────

class HelpQueryService {

  // GET /help-queries/recipients — returns selectable superiors for SHOP_OWNER
  async getAvailableRecipients(requestingUser) {
    const { availableForSelection } = await _resolveRecipientConfig(requestingUser);
    return availableForSelection.map((u) => ({
      _id:           u._id,
      name:          u.name,
      roleCode:      u.roleId?.roleCode ?? null,
      roleName:      u.roleId?.roleName ?? null,
      mobileNumbers: u.mobileNumbers,
    }));
  }

  // POST /help-queries
  async create(data, requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;
    const { message, recipientRoles = [] } = data;

    if (!message?.trim()) {
      throw Object.assign(new Error(MESSAGES.HELP_QUERY_MESSAGE_REQUIRED), { statusCode: 400 });
    }

    // USER, ADMIN, STAFF — no selection allowed
    if (roleCode !== ROLES.SHOP_OWNER && recipientRoles.length) {
      throw Object.assign(new Error(MESSAGES.HELP_QUERY_AUTO_RECIPIENTS), { statusCode: 400 });
    }

    const { autoRecipients, requiresSelection, availableForSelection } =
      await _resolveRecipientConfig(requestingUser);

    // SHOP_OWNER — must send at least 1 role
    if (requiresSelection) {
      if (!recipientRoles.length) {
        throw Object.assign(new Error(MESSAGES.HELP_QUERY_ROLE_REQUIRED), { statusCode: 400 });
      }

      const allowedRoles = [ROLES.STAFF, ROLES.ADMIN];
      const invalidRoles = recipientRoles.filter((r) => !allowedRoles.includes(r));
      if (invalidRoles.length) {
        throw Object.assign(new Error(MESSAGES.HELP_QUERY_INVALID_ROLES), { statusCode: 400 });
      }

      // Resolve actual user IDs from hierarchy chain by role
      const matched = availableForSelection.filter((u) =>
        recipientRoles.includes(u.roleId?.roleCode)
      );

      if (!matched.length) {
        throw Object.assign(new Error(MESSAGES.HELP_QUERY_NO_SUPERIORS), { statusCode: 400 });
      }

      const recipients = matched.map((u) => ({ userId: u._id, readAt: null }));

      const query = await helpQueryRepository.create({
        message: message.trim(),
        raisedBy: requestingUser._id,
        recipients,
        superAdminRead: null,
      });

      return helpQueryRepository.findById(query._id);
    }

    // USER / ADMIN / STAFF — auto recipients
    const recipients = autoRecipients.map((u) => ({ userId: u._id, readAt: null }));

    const query = await helpQueryRepository.create({
      message: message.trim(),
      raisedBy: requestingUser._id,
      recipients,
      superAdminRead: null,
    });

    return helpQueryRepository.findById(query._id);
  }

  // GET /help-queries
  async getAll(requestingUser, query = {}) {
    const roleCode = requestingUser.roleId?.roleCode;
    const userId   = requestingUser._id.toString();
    let filter;

    if (roleCode === ROLES.SUPER_ADMIN) {
      filter = {};
    } else {
      filter = {
        $or: [
          { raisedBy: requestingUser._id },
          { 'recipients.userId': requestingUser._id },
        ],
      };
    }

    if (query.isResolved === 'true') filter.isResolved = true;
    else if (query.isResolved === 'false') filter.isResolved = false;

    const { docs, pagination } = await helpQueryRepository.findAll(filter, query);
    return {
      queries: docs.map((q) => _formatQuery(q, userId, roleCode)),
      pagination,
    };
  }

  // GET /help-queries/:id — auto mark as read
  async getById(id, requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;
    const userId   = requestingUser._id.toString();

    const query = await helpQueryRepository.findById(id);
    if (!query) throw Object.assign(new Error(MESSAGES.HELP_QUERY_NOT_FOUND), { statusCode: 404 });

    const isRaiser    = query.raisedBy._id.toString() === userId;
    const isRecipient = query.recipients.some((r) => r.userId._id.toString() === userId);
    const isSuperAdmin = roleCode === ROLES.SUPER_ADMIN;

    if (!isRaiser && !isRecipient && !isSuperAdmin) {
      throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
    }

    if (isSuperAdmin && !query.superAdminRead) {
      await helpQueryRepository.markSuperAdminRead(id);
      query.superAdminRead = new Date();
    } else if (isRecipient) {
      const rec = query.recipients.find((r) => r.userId._id.toString() === userId);
      if (rec && !rec.readAt) {
        await helpQueryRepository.markRecipientRead(id, requestingUser._id);
        rec.readAt = new Date();
      }
    }

    return _formatQuery(query, userId, roleCode);
  }

  // PATCH /help-queries/:id/read
  async markRead(id, requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;
    const userId   = requestingUser._id.toString();

    const query = await helpQueryRepository.findById(id);
    if (!query) throw Object.assign(new Error(MESSAGES.HELP_QUERY_NOT_FOUND), { statusCode: 404 });

    if (roleCode === ROLES.SUPER_ADMIN) {
      await helpQueryRepository.markSuperAdminRead(id);
    } else {
      const isRecipient = query.recipients.some((r) => r.userId._id.toString() === userId);
      if (!isRecipient) throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
      await helpQueryRepository.markRecipientRead(id, requestingUser._id);
    }

    return helpQueryRepository.findById(id).then((q) => _formatQuery(q, userId, roleCode));
  }

  // PATCH /help-queries/:id/resolve — SUPER_ADMIN only
  async resolve(id, requestingUser) {
    if (requestingUser.roleId?.roleCode !== ROLES.SUPER_ADMIN) {
      throw Object.assign(new Error(MESSAGES.ACCESS_DENIED), { statusCode: 403 });
    }
    const query = await helpQueryRepository.findById(id);
    if (!query) throw Object.assign(new Error(MESSAGES.HELP_QUERY_NOT_FOUND), { statusCode: 404 });
    if (query.isResolved) throw Object.assign(new Error(MESSAGES.HELP_QUERY_ALREADY_RESOLVED), { statusCode: 409 });
    await helpQueryRepository.markResolved(id);
    return helpQueryRepository.findById(id).then((q) =>
      _formatQuery(q, requestingUser._id.toString(), ROLES.SUPER_ADMIN)
    );
  }

  // GET /help-queries/unread-count
  async getUnreadCount(requestingUser) {
    const roleCode = requestingUser.roleId?.roleCode;
    if (roleCode === ROLES.SUPER_ADMIN) {
      const count = await helpQueryRepository.countUnreadSuperAdmin();
      return { unreadCount: count };
    }
    const count = await helpQueryRepository.countUnread(requestingUser._id);
    return { unreadCount: count };
  }
}

// ── Format helper ─────────────────────────────────────────────────────────────

const _formatQuery = (q, requestingUserId, roleCode) => {
  const obj = q.toObject ? q.toObject() : q;

  const recipients = (obj.recipients ?? []).map((r) => ({
    _id:           r.userId?._id ?? r.userId,
    name:          r.userId?.name ?? null,
    roleCode:      r.userId?.roleId?.roleCode ?? null,
    roleName:      r.userId?.roleId?.roleName ?? null,
    mobileNumbers: r.userId?.mobileNumbers ?? [],
    isRead:        !!r.readAt,
    readAt:        r.readAt ?? null,
  }));

  const isSuperAdmin = roleCode === ROLES.SUPER_ADMIN;
  const isRaiser     = obj.raisedBy?._id?.toString() === requestingUserId
                    || obj.raisedBy?.toString() === requestingUserId;
  const myRecipient  = (obj.recipients ?? []).find(
    (r) => (r.userId?._id?.toString() ?? r.userId?.toString()) === requestingUserId
  );

  return {
    _id:     obj._id,
    queryId: obj.queryId,
    message: obj.message,
    raisedBy: {
      _id:           obj.raisedBy?._id ?? obj.raisedBy,
      name:          obj.raisedBy?.name ?? null,
      roleCode:      obj.raisedBy?.roleId?.roleCode ?? null,
      roleName:      obj.raisedBy?.roleId?.roleName ?? null,
      mobileNumbers: obj.raisedBy?.mobileNumbers ?? [],
    },
    recipients,
    superAdminRead: obj.superAdminRead ?? null,
    isResolved:     obj.isResolved,
    resolvedAt:     obj.resolvedAt ?? null,
    myReadStatus: isSuperAdmin
      ? { isRead: !!obj.superAdminRead, readAt: obj.superAdminRead ?? null }
      : isRaiser
        ? { isRead: true, readAt: obj.createdAt }
        : { isRead: !!myRecipient?.readAt, readAt: myRecipient?.readAt ?? null },
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
};

module.exports = new HelpQueryService();
