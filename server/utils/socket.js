const socketIo = require("socket.io");

let io;

// Initialize Socket.io and export it for use in other parts of the app
const initSocket = (server) => {
  io = socketIo(server, {
    cors: {
      origin: "*", // Allow requests from any origin (adjust this as needed)
      methods: ["GET", "POST"],
    },
  });

  // Handle connection
  io.on("connection", (socket) => {
    // Connect user to personal room if userId is provided
    const userId = socket.handshake.query.userId;
    if (userId) {
      socket.join(`user_${userId}`);
    }

    // Handle joining a room (generic)
    socket.on("joinRoom", (roomId) => {
      socket.join(roomId); // Join the specific room (e.g., fileId)
    });

    // Handle disconnection
    socket.on("disconnect", () => {
    });
  });
};

const getIO = () => io;

// Emit events for real-time updates
const emitVerificationUpdate = (fileId, status) => {
  if (io) {
    // Emit the status update to the specific room (fileId)
    io.to(fileId).emit("verificationUpdate", { status });
  }
};

module.exports = { initSocket, emitVerificationUpdate, getIO };
