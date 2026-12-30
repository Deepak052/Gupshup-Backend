import mongoose from "mongoose";
import { Chat } from "../models/chat.model.js";
import { Message } from "../models/message.model.js";
import { ApiError } from "../utils/ApiError.js";
import httpStatus from "http-status";

const CHAT_MEMBER_FIELDS = "firstName lastName email phone avatar statusMessage status";

const populateChatQuery = (query) =>
  query
    .populate("members", CHAT_MEMBER_FIELDS)
    .populate("groupAdmin", CHAT_MEMBER_FIELDS)
    .populate({
      path: "lastMessage",
      populate: { path: "sender", select: "firstName lastName avatar" },
    });

export const accessOrCreateChatService = async (
  loggedInUserId,
  otherUserId
) => {
  if (!otherUserId || !mongoose.Types.ObjectId.isValid(otherUserId)) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Valid userId param is required"
    );
  }

  if (loggedInUserId.toString() === otherUserId.toString()) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "You cannot start a chat with yourself"
    );
  }

  // Check if a chat already exists
  let chat = await Chat.findOne({
    isGroupChat: false,
    members: { $all: [loggedInUserId, otherUserId], $size: 2 },
  });

  if (chat) {
    // If the user previously deleted this chat, restore it
    if (chat.deletedBy.some((id) => id.toString() === loggedInUserId.toString())) {
      chat.deletedBy = chat.deletedBy.filter(
        (id) => id.toString() !== loggedInUserId.toString()
      );
      await chat.save();
    }
    return populateChatQuery(Chat.findById(chat._id));
  }

  // Else create new chat
  const newChat = await Chat.create({
    members: [loggedInUserId, otherUserId],
  });

  return populateChatQuery(Chat.findById(newChat._id));
};

export const createGroupChatService = async (
  loggedInUserId,
  groupName,
  users
) => {
  if (!groupName || !groupName.trim() || !Array.isArray(users) || users.length < 2) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Group name and at least 2 members required"
    );
  }

  // Deduplicate users and always include creator
  const uniqueIds = new Set(
    users
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => id.toString())
  );
  uniqueIds.add(loggedInUserId.toString());

  if (uniqueIds.size < 3) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Group chat requires at least 2 other valid members"
    );
  }

  const groupChat = await Chat.create({
    chatName: groupName.trim(),
    isGroupChat: true,
    members: Array.from(uniqueIds),
    groupAdmin: loggedInUserId,
  });

  return populateChatQuery(Chat.findById(groupChat._id));
};

export const fetchUserChatsService = async (userId) => {
  const chats = await populateChatQuery(
    Chat.find({
      members: { $in: [userId] },
      deletedBy: { $ne: userId },
    }).sort({ updatedAt: -1 })
  );

  // Format user-specific flags and respect clearedBy on lastMessage
  return chats.map((chat) => {
    const obj = chat.toObject();
    const uid = userId.toString();
    const clearRecord = (obj.clearedBy || []).find(
      (c) => c.user && c.user.toString() === uid
    );
    if (
      clearRecord &&
      obj.lastMessage &&
      new Date(obj.lastMessage.createdAt) <= new Date(clearRecord.timestamp)
    ) {
      obj.lastMessage = null;
    }
    const unreadRecord = (obj.unreadCounts || []).find(
      (u) => u.user && u.user.toString() === uid
    );
    obj.unread = unreadRecord ? unreadRecord.count : 0;
    obj.isFavourite = (obj.favouritedBy || []).some((id) => id.toString() === uid);
    obj.isMuted = (obj.mutedBy || []).some((id) => id.toString() === uid);
    obj.isArchived = (obj.archivedBy || []).some((id) => id.toString() === uid);
    return obj;
  });
};

export const getGroupChatByIdService = async (chatId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid chat ID");
  }

  const chat = await populateChatQuery(
    Chat.findOne({
      _id: chatId,
      members: { $in: [userId] },
    })
  );

  if (!chat) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "Chat not found or you are not a member"
    );
  }

  return chat;
};

export const clearChatService = async (chatId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid chat ID");
  }
  const chat = await Chat.findOne({ _id: chatId, members: { $in: [userId] } });
  if (!chat) throw new ApiError(httpStatus.NOT_FOUND, "Chat not found");

  chat.clearedBy = chat.clearedBy.filter(
    (c) => c.user.toString() !== userId.toString()
  );
  chat.clearedBy.push({ user: userId, timestamp: new Date() });

  // Reset unread count for user
  chat.unreadCounts = (chat.unreadCounts || []).filter(
    (u) => u.user.toString() !== userId.toString()
  );

  await chat.save();
  return chat;
};

export const deleteChatService = async (chatId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid chat ID");
  }
  const chat = await Chat.findOne({ _id: chatId, members: { $in: [userId] } });
  if (!chat) throw new ApiError(httpStatus.NOT_FOUND, "Chat not found");

  if (!chat.deletedBy.some((id) => id.toString() === userId.toString())) {
    chat.deletedBy.push(userId);
  }
  // Also mark cleared so previous messages don't reappear if chat is reopened
  chat.clearedBy = chat.clearedBy.filter(
    (c) => c.user.toString() !== userId.toString()
  );
  chat.clearedBy.push({ user: userId, timestamp: new Date() });
  chat.unreadCounts = (chat.unreadCounts || []).filter(
    (u) => u.user.toString() !== userId.toString()
  );
  await chat.save();
  return chat;
};

export const toggleChatArrayFieldService = async (chatId, userId, field) => {
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid chat ID");
  }
  const chat = await Chat.findOne({ _id: chatId, members: { $in: [userId] } });
  if (!chat) throw new ApiError(httpStatus.NOT_FOUND, "Chat not found");

  const uid = userId.toString();
  const exists = (chat[field] || []).some((id) => id.toString() === uid);
  if (exists) {
    chat[field] = chat[field].filter((id) => id.toString() !== uid);
  } else {
    chat[field].push(userId);
  }
  await chat.save();
  return { chat, value: !exists };
};

export const markChatReadService = async (chatId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid chat ID");
  }
  const chat = await Chat.findOne({ _id: chatId, members: { $in: [userId] } });
  if (!chat) throw new ApiError(httpStatus.NOT_FOUND, "Chat not found");

  const record = (chat.unreadCounts || []).find(
    (u) => u.user.toString() === userId.toString()
  );
  if (record) {
    record.count = 0;
    await chat.save();
  }
  return chat;
};

export const getChatMediaService = async (chatId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid chat ID");
  }
  const chat = await Chat.findOne({ _id: chatId, members: { $in: [userId] } });
  if (!chat) throw new ApiError(httpStatus.NOT_FOUND, "Chat not found");

  const filter = {
    chat: chatId,
    "attachments.0": { $exists: true },
  };
  const clearRecord = (chat.clearedBy || []).find(
    (c) => c.user && c.user.toString() === userId.toString()
  );
  if (clearRecord) {
    filter.createdAt = { $gt: clearRecord.timestamp };
  }

  const messages = await Message.find(filter)
    .select("attachments createdAt sender")
    .sort({ createdAt: -1 })
    .limit(50);

  return messages.flatMap((m) =>
    m.attachments.map((a) => ({
      ...a.toObject(),
      messageId: m._id,
      createdAt: m.createdAt,
    }))
  );
};
