const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const PRODUCTS_ROOM = 'products';
const ADMINS_ROOM = 'admins';

/**
 * Attach Socket.IO to the HTTP server with JWT handshake authentication.
 * @param {import('http').Server} httpServer
 * @returns {Server}
 */
function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: '*' }
  });

  // Reject connections without a valid JWT
  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication failed'));
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      socket.userType = decoded.type;
      return next();
    } catch (_err) {
      return next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    if (socket.userType === 'admin') {
      socket.join(ADMINS_ROOM);
    }

    console.log(`User ${socket.userId} (${socket.userType}) connected (socket ${socket.id})`);

    socket.on('products:join', () => socket.join(PRODUCTS_ROOM));
    socket.on('products:leave', () => socket.leave(PRODUCTS_ROOM));

    socket.on('disconnect', () => {
      console.log(`User ${socket.userId} disconnected (socket ${socket.id})`);
    });
  });

  return io;
}

module.exports = { initSocket, PRODUCTS_ROOM, ADMINS_ROOM };
