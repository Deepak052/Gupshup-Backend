import express from "express";
import {
  sendMessage,
  getAllMessages,
  toggleStarMessage,
  getStarredMessages,
  deleteMessage,
} from "../controllers/message.controller.js";
import { verifyJWT } from "../middlewares/users.auth.middleware.js";

const router = express.Router();

router.post("/", verifyJWT, sendMessage); // Send a message
router.get("/starred", verifyJWT, getStarredMessages); // Get starred messages
router.get("/:chatId", verifyJWT, getAllMessages); // Get all messages for a chat
router.put("/:messageId/star", verifyJWT, toggleStarMessage); // Star/unstar message
router.delete("/:messageId", verifyJWT, deleteMessage); // Delete own message

export default router;
