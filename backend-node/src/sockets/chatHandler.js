const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { getJwtSecret } = require('../middlewares/authMiddleware');

/**
 * Socket.io chat handler — real-time tenant <-> owner messaging.
 * Client connects with ?token=<jwt>. Rooms are scoped per user:
 *   - user:<id> for direct notifications and messages
 *   - property:<id> only for verified participants (owner, admin, or paying/visiting tenant)
 * Messages are persisted to chat_messages.
 */
function registerChatHandler(io) {
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) return next(new Error('Authentication required'));
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      try {
        const [[u]] = await db.query(
          'SELECT id, role, account_status FROM users WHERE id = ?',
          [decoded.id]
        );
        if (!u || u.account_status === 'DELETED' || u.account_status === 'BLOCKED') {
          return next(new Error('Account access denied'));
        }
        decoded.role = u.role;
        decoded.account_status = u.account_status;
      } catch {
        // allow fallback if DB temporarily unreachable
      }
      socket.user = decoded;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);

    socket.on('join:property', async ({ propertyId }) => {
      if (!propertyId) return;
      const [[prop]] = await db.query('SELECT owner_id FROM properties WHERE id = ?', [propertyId]).catch(() => [[null]]);
      if (!prop) return socket.emit('error:message', 'Property not found');

      const isOwnerOrAdmin = prop.owner_id === userId || socket.user.role === 'ADMIN';
      if (!isOwnerOrAdmin) {
        const [[participant]] = await db.query(
          `SELECT id FROM payments WHERE payer_id = ? AND property_id = ? AND status IN ('SUCCESS','REFUND_REQUESTED','REFUNDED')
           UNION ALL
           SELECT id FROM visit_bookings WHERE tenant_id = ? AND property_id = ?
           LIMIT 1`,
          [userId, propertyId, userId, propertyId]
        ).catch(() => [[null]]);
        if (!participant) {
          return socket.emit('error:message', 'Unlock or book a visit before joining this property chat');
        }
      }

      socket.join(`property:${propertyId}`);
      socket.emit('joined', { propertyId });
    });

    socket.on('message:send', async ({ propertyId, receiverId, message }) => {
      if (socket.user.account_status === 'SUSPENDED') {
        return socket.emit('error:message', 'Account suspended: messaging is disabled');
      }
      const text = String(message || '').trim().slice(0, 2000);
      if (!propertyId || !receiverId || !text) return;
      if (String(receiverId) === String(userId)) return;
      try {
        await db.query(
          'INSERT INTO chat_messages (id, property_id, sender_id, receiver_id, message) VALUES (UUID(), ?, ?, ?, ?)',
          [propertyId, userId, receiverId, text]
        );
        const payload = { propertyId, senderId: userId, receiverId, message: text, createdAt: new Date().toISOString() };
        io.to(`user:${userId}`).to(`user:${receiverId}`).emit('message:new', payload);
      } catch {
        socket.emit('error:message', 'Failed to send message');
      }
    });

    socket.on('message:history', async ({ propertyId, withUserId }) => {
      if (!propertyId || !withUserId) return;
      const [rows] = await db.query(
        `SELECT id, sender_id, receiver_id, message, read_at, created_at FROM chat_messages
         WHERE property_id = ? AND ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))
         ORDER BY created_at ASC LIMIT 200`,
        [propertyId, userId, withUserId, withUserId, userId]
      ).catch(() => [[]]);
      socket.emit('message:history', { propertyId, messages: rows });
    });
  });
}

module.exports = { registerChatHandler };
