import { asyncHandler } from "../utils/asyncHandler.js";
import {
  accessOrCreateChatService,
  createGroupChatService,
  fetchUserChatsService,
  getGroupChatByIdService,
  clearChatService,
  deleteChatService,
  toggleChatArrayFieldService,
  markChatReadService,
  getChatMediaService,
} from "../services/chat.service.js";

export const accessOrCreateChat = asyncHandler(async (req, res) => {
  const chat = await accessOrCreateChatService(req.user._id, req.body.userId);
  res.status(200).json({ success: true, chat });
});

export const fetchUserChats = asyncHandler(async (req, res) => {
  const chats = await fetchUserChatsService(req.user._id);
  res.status(200).json({ success: true, chats });
});

export const createGroupChat = asyncHandler(async (req, res) => {
  const { users, name } = req.body;

  const group = await createGroupChatService(req.user._id, name, users);

  // Broadcast group creation to all members via Socket.IO
  const io = req.app.get("io");
  if (io && group) {
    group.members.forEach((member) => {
      const memberId = member._id ? member._id.toString() : member.toString();
      if (memberId !== req.user._id.toString()) {
        io.to(memberId).emit("group-created", { chat: group });
      }
    });
  }

  res.status(201).json({ success: true, group });
});

export const getGroupChatById = asyncHandler(async (req, res) => {
  const chat = await getGroupChatByIdService(req.params.chatId, req.user._id);
  res.status(200).json({ success: true, chat });
});

export const clearChat = asyncHandler(async (req, res) => {
  const chat = await clearChatService(req.params.chatId, req.user._id);
  res.status(200).json({ success: true, chat, message: "Chat cleared successfully" });
});

export const deleteChat = asyncHandler(async (req, res) => {
  const chat = await deleteChatService(req.params.chatId, req.user._id);
  res.status(200).json({ success: true, chat, message: "Chat deleted successfully" });
});

export const toggleFavourite = asyncHandler(async (req, res) => {
  const { value } = await toggleChatArrayFieldService(
    req.params.chatId,
    req.user._id,
    "favouritedBy"
  );
  res.status(200).json({ success: true, isFavourite: value });
});

export const toggleMute = asyncHandler(async (req, res) => {
  const { value } = await toggleChatArrayFieldService(
    req.params.chatId,
    req.user._id,
    "mutedBy"
  );
  res.status(200).json({ success: true, isMuted: value });
});

export const toggleArchive = asyncHandler(async (req, res) => {
  const { value } = await toggleChatArrayFieldService(
    req.params.chatId,
    req.user._id,
    "archivedBy"
  );
  res.status(200).json({ success: true, isArchived: value });
});

export const markChatRead = asyncHandler(async (req, res) => {
  await markChatReadService(req.params.chatId, req.user._id);
  res.status(200).json({ success: true });
});

export const getChatMedia = asyncHandler(async (req, res) => {
  const media = await getChatMediaService(req.params.chatId, req.user._id);
  res.status(200).json({ success: true, media });
});
