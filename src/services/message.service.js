import mongoose from "mongoose";
import { Message } from "../models/message.model.js";
import { Chat } from "../models/chat.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import httpStatus from "http-status";

export const sendMessageService = async ({
  senderId,
  content = "",
  chatId,
  attachments = [],
}) => {
  const hasContent = typeof content === "string" && content.trim().length > 0;
  const hasAttachments = Array.isArray(attachments) && attachments.length > 0;

  if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Valid chatId is required");
  }
  if (!hasContent && !hasAttachments) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Message content or attachment is required"
    );
  }

  // Validate that the chat exists and the sender is a member
  const chat = await Chat.findById(chatId);
  if (!chat) {
    throw new ApiError(httpStatus.NOT_FOUND, "Chat not found");
  }

  const isMember = chat.members.some(
    (m) => m.toString() === senderId.toString()
  );
  if (!isMember) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not a member of this chat"
    );
  }

  // Check if either user blocked the other in 1-to-1 chats
  if (!chat.isGroupChat && chat.members.length === 2) {
    const otherMemberId = chat.members.find(
      (m) => m.toString() !== senderId.toString()
    );
    const [senderUser, receiverUser] = await Promise.all([
      User.findById(senderId).select("blockedUsers"),
      User.findById(otherMemberId).select("blockedUsers"),
    ]);
    if (
      senderUser?.blockedUsers?.some(
        (id) => id.toString() === otherMemberId.toString()
      )
    ) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "You have blocked this user. Unblock them to send messages."
      );
    }
    if (
      receiverUser?.blockedUsers?.some(
        (id) => id.toString() === senderId.toString()
      )
    ) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "You cannot send messages to this user."
      );
    }
  }

  let newMessage = await Message.create({
    sender: senderId,
    content: hasContent ? content.trim() : "",
    chat: chatId,
    attachments: hasAttachments ? attachments : [],
  });

  // Update chat's lastMessage, restore deletedBy, update unreadCounts, and bump updatedAt
  chat.lastMessage = newMessage._id;
  chat.deletedBy = [];
  if (!Array.isArray(chat.unreadCounts)) {
    chat.unreadCounts = [];
  }
  chat.members.forEach((memberId) => {
    const mId = memberId.toString();
    if (mId === senderId.toString()) return;
    const existing = chat.unreadCounts.find((u) => u.user.toString() === mId);
    if (existing) {
      existing.count += 1;
    } else {
      chat.unreadCounts.push({ user: memberId, count: 1 });
    }
  });
  await chat.save();

  // Populate sender & chat members (so socket can deliver to all members)
  newMessage = await newMessage.populate([
    { path: "sender", select: "firstName lastName avatar email" },
    {
      path: "chat",
      populate: { path: "members", select: "_id firstName lastName avatar email" },
    },
  ]);

  return newMessage;
};

export const getAllMessagesService = async (chatId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Valid chatId is required");
  }

  const chat = await Chat.findById(chatId);
  if (!chat) {
    throw new ApiError(httpStatus.NOT_FOUND, "Chat not found");
  }

  const isMember = chat.members.some(
    (m) => m.toString() === userId.toString()
  );
  if (!isMember) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not a member of this chat"
    );
  }

  const filter = { chat: chatId };
  const clearRecord = (chat.clearedBy || []).find(
    (c) => c.user && c.user.toString() === userId.toString()
  );
  if (clearRecord) {
    filter.createdAt = { $gt: clearRecord.timestamp };
  }

  return Message.find(filter)
    .populate("sender", "firstName lastName avatar email")
    .populate("chat")
    .sort({ createdAt: 1 });
};

export const toggleStarMessageService = async (messageId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid message ID");
  }

  const message = await Message.findById(messageId).populate("chat");
  if (!message) {
    throw new ApiError(httpStatus.NOT_FOUND, "Message not found");
  }

  const isMember = message.chat.members.some(
    (m) => m.toString() === userId.toString()
  );
  if (!isMember) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not a member of this chat"
    );
  }

  const uid = userId.toString();
  const isStarred = (message.isStarredBy || []).some(
    (id) => id.toString() === uid
  );
  if (isStarred) {
    message.isStarredBy = message.isStarredBy.filter(
      (id) => id.toString() !== uid
    );
  } else {
    message.isStarredBy.push(userId);
  }
  await message.save();
  return { message, isStarred: !isStarred };
};

export const getStarredMessagesService = async (userId) => {
  return Message.find({ isStarredBy: userId })
    .populate("sender", "firstName lastName avatar email")
    .populate({
      path: "chat",
      populate: { path: "members", select: "firstName lastName avatar email" },
    })
    .sort({ createdAt: -1 });
};

export const deleteMessageService = async (messageId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid message ID");
  }

  const message = await Message.findById(messageId);
  if (!message) {
    throw new ApiError(httpStatus.NOT_FOUND, "Message not found");
  }

  if (message.sender.toString() !== userId.toString()) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You can only delete your own messages"
    );
  }

  const chatId = message.chat;
  await Message.deleteOne({ _id: messageId });

  // Update chat.lastMessage if the deleted message was the latest
  const chat = await Chat.findById(chatId);
  if (chat && chat.lastMessage && chat.lastMessage.toString() === messageId) {
    const latest = await Message.findOne({ chat: chatId }).sort({ createdAt: -1 });
    chat.lastMessage = latest ? latest._id : null;
    await chat.save();
  }

  return { messageId, chatId };
};
