import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import httpStatus from "http-status";

//get all users (exclude unverified signups)
export const getAllUsersService = async () => {
  const users = await User.find({ isVerified: { $ne: false } }).select(
    "firstName lastName email phone avatar statusMessage status _id"
  );

  return users || [];
};

//get current logged-in user (full safe profile)
export const getCurrentUserService = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid user ID format");
  }

  const user = await User.findById(id)
    .select("-otp -refreshToken -accessToken")
    .populate("blockedUsers", "firstName lastName email avatar _id");

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }
  return user;
};

//get user by id
export const getUserByIdService = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid user ID format");
  }

  const user = await User.findById(id).select(
    "firstName lastName email phone avatar statusMessage theme notificationPreferences blockedUsers status _id"
  );

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }
  return user;
};

export const updateUserProfileService = async (userId, updateData) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid user ID format");
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updateData },
    { new: true }
  ).select("-otp -refreshToken -accessToken");

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  return user;
};

export const updateUserSettingsService = async (userId, settingsData) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid user ID format");
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: settingsData },
    { new: true }
  ).select("-otp -refreshToken -accessToken");

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  return user;
};

export const blockUserService = async (userId, targetUserId) => {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid target user ID format");
  }
  if (userId.toString() === targetUserId.toString()) {
    throw new ApiError(httpStatus.BAD_REQUEST, "You cannot block yourself");
  }
  const user = await User.findByIdAndUpdate(
    userId,
    { $addToSet: { blockedUsers: targetUserId } },
    { new: true }
  ).select("-otp -refreshToken -accessToken");
  return user;
};

export const unblockUserService = async (userId, targetUserId) => {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid target user ID format");
  }
  const user = await User.findByIdAndUpdate(
    userId,
    { $pull: { blockedUsers: targetUserId } },
    { new: true }
  ).select("-otp -refreshToken -accessToken");
  return user;
};

export const reportUserService = async (userId, targetUserId) => {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid target user ID format");
  }
  if (userId.toString() === targetUserId.toString()) {
    throw new ApiError(httpStatus.BAD_REQUEST, "You cannot report yourself");
  }
  const user = await User.findByIdAndUpdate(
    userId,
    { $addToSet: { reportedUsers: targetUserId } },
    { new: true }
  ).select("-otp -refreshToken -accessToken");
  return user;
};
