import express from "express";
import {
  accessOrCreateChat,
  createGroupChat,
  fetchUserChats,
  getGroupChatById,
  clearChat,
  deleteChat,
  toggleFavourite,
  toggleMute,
  toggleArchive,
  markChatRead,
  getChatMedia,
} from "../controllers/chat.controller.js";
import { verifyJWT } from "../middlewares/users.auth.middleware.js";

const router = express.Router();

router.post("/", verifyJWT, accessOrCreateChat); // Create or access chat
router.get("/", verifyJWT, fetchUserChats); // Get all chats for a user
router.post("/group", verifyJWT, createGroupChat); // Create group chat
router.get("/:chatId", verifyJWT, getGroupChatById); // Get chat by ID
router.get("/:chatId/media", verifyJWT, getChatMedia); // Get media attachments in chat

router.put("/:chatId/clear", verifyJWT, clearChat); // Clear chat for user
router.put("/:chatId/delete", verifyJWT, deleteChat); // Delete chat for user
router.put("/:chatId/favourite", verifyJWT, toggleFavourite); // Toggle favourite
router.put("/:chatId/mute", verifyJWT, toggleMute); // Toggle mute
router.put("/:chatId/archive", verifyJWT, toggleArchive); // Toggle archive
router.put("/:chatId/read", verifyJWT, markChatRead); // Mark chat as read

export default router;
