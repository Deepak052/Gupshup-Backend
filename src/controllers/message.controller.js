import { asyncHandler } from "../utils/asyncHandler.js";
import {
  sendMessageService,
  getAllMessagesService,
  toggleStarMessageService,
  getStarredMessagesService,
  deleteMessageService,
} from "../services/message.service.js";

export const sendMessage = asyncHandler(async (req, res) => {
  const { content, chatId, attachments } = req.body;
  const message = await sendMessageService({
    senderId: req.user._id,
    content,
    chatId,
    attachments,
  });

  // Deliver to all other members' personal rooms via Socket.IO
  const io = req.app.get("io");
  if (io && message?.chat?.members) {
    message.chat.members.forEach((member) => {
      const memberId = member._id ? member._id.toString() : member.toString();
      if (memberId !== req.user._id.toString()) {
        io.to(memberId).emit("receive-message", {
          chatId: message.chat._id.toString(),
          message,
        });
      }
    });
  }

  res.status(201).json({ success: true, message });
});

export const getAllMessages = asyncHandler(async (req, res) => {
  const messages = await getAllMessagesService(req.params.chatId, req.user._id);
  res.status(200).json({ success: true, messages });
});

export const toggleStarMessage = asyncHandler(async (req, res) => {
  const { message, isStarred } = await toggleStarMessageService(
    req.params.messageId,
    req.user._id
  );
  res.status(200).json({ success: true, isStarred, message });
});

export const getStarredMessages = asyncHandler(async (req, res) => {
  const messages = await getStarredMessagesService(req.user._id);
  res.status(200).json({ success: true, messages });
});

export const deleteMessage = asyncHandler(async (req, res) => {
  const { messageId, chatId } = await deleteMessageService(
    req.params.messageId,
    req.user._id
  );
  const io = req.app.get("io");
  if (io) {
    io.to(chatId.toString()).emit("message-deleted", {
      chatId: chatId.toString(),
      messageId,
    });
  }
  res.status(200).json({ success: true, messageId, chatId });
});
