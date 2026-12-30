// /socket/socket.js
// Map userId -> Set of socketIds (supports multiple tabs/devices)
const onlineUsers = new Map();

const addOnlineUser = (userId, socketId) => {
  if (!userId) return;
  const uid = userId.toString();
  if (!onlineUsers.has(uid)) {
    onlineUsers.set(uid, new Set());
  }
  onlineUsers.get(uid).add(socketId);
};

const removeOnlineSocket = (socketId) => {
  for (const [userId, sockets] of onlineUsers.entries()) {
    if (sockets.has(socketId)) {
      sockets.delete(socketId);
      if (sockets.size === 0) {
        onlineUsers.delete(userId);
      }
      break;
    }
  }
};

const getTargetRoom = (idOrSocket) => {
  if (!idOrSocket) return null;
  const key = idOrSocket.toString();
  // Both personal rooms (userId) and socketIds work with io.to(...) / socket.to(...)
  return key;
};

const socketHandler = (io) => {
  io.on("connection", (socket) => {
    console.log("🟢 New socket connected:", socket.id);

    // Join user to personal room with their userId
    socket.on("setup", (userData) => {
      if (!userData?._id) return;
      const uid = userData._id.toString();
      socket.userId = uid;
      socket.join(uid);
      addOnlineUser(uid, socket.id);
      io.emit("online-users", Array.from(onlineUsers.keys()));
      socket.emit("connected");
    });

    // Optional manual client relay (server already emits on POST /message)
    socket.on("send-message", (data) => {
      if (!data?.chatId || !data?.message) return;
      socket.in(data.chatId.toString()).emit("receive-message", {
        chatId: data.chatId.toString(),
        message: data.message,
      });
    });

    // Join a chat room
    socket.on("join chat", (room) => {
      if (!room) return;
      socket.join(room.toString());
    });

    // Leave a chat room
    socket.on("leave chat", (room) => {
      if (!room) return;
      socket.leave(room.toString());
    });

    // Typing indicators
    socket.on("typing", ({ chatId, userId }) => {
      if (!chatId) return;
      socket.in(chatId.toString()).emit("typing", { chatId: chatId.toString(), userId });
    });

    socket.on("stop-typing", ({ chatId, userId }) => {
      if (!chatId) return;
      socket.in(chatId.toString()).emit("stop-typing", { chatId: chatId.toString(), userId });
    });

    // WebRTC Signaling Events
    socket.on("call-user", (data) => {
      const targetUserId = data?.userToCall?.toString();
      if (!targetUserId || !onlineUsers.has(targetUserId)) {
        socket.emit("user-offline", { userId: targetUserId });
        return;
      }
      socket.to(targetUserId).emit("call-made", {
        offer: data.offer,
        socketId: socket.id,
        callerId: data.callerId,
        chatId: data.chatId,
      });
    });

    socket.on("make-answer", (data) => {
      const target = getTargetRoom(data?.to);
      if (target) {
        socket.to(target).emit("answer-made", {
          socketId: socket.id,
          answer: data.answer,
        });
      }
    });

    socket.on("ice-candidate", (data) => {
      const target = getTargetRoom(data?.to);
      if (target && data.candidate) {
        socket.to(target).emit("ice-candidate-received", {
          socketId: socket.id,
          candidate: data.candidate,
        });
      }
    });

    socket.on("call-rejected", (data) => {
      const target = getTargetRoom(data?.to);
      if (target) {
        socket.to(target).emit("call-rejected");
      }
    });

    socket.on("end-call", (data) => {
      const target = getTargetRoom(data?.to);
      if (target) {
        socket.to(target).emit("call-ended");
      }
    });

    // Handle disconnect
    socket.on("disconnect", () => {
      removeOnlineSocket(socket.id);
      console.log("🔴 Socket disconnected:", socket.id);
      io.emit("online-users", Array.from(onlineUsers.keys()));
    });
  });
};

export default socketHandler;
