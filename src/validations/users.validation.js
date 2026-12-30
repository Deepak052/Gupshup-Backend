import Joi from "joi";

// Import custom validation functions if needed
import { objectId, customJoi } from "./custom.validation.js";

const userSignup = {
  body: Joi.object().keys({
    email: Joi.string().trim().lowercase().email().required().messages({
      "string.base": "Email must be a string",
      "string.email": "Email must be a valid email address",
      "string.empty": "Email is required",
      "any.required": "Email is required",
    }),
    firstName: Joi.string().trim().min(1).required().messages({
      "string.base": "First name must be a string",
      "string.empty": "First name is required",
      "any.required": "First name is required",
    }),
    lastName: Joi.string().trim().min(1).required().messages({
      "string.base": "Last name must be a string",
      "string.empty": "Last name is required",
      "any.required": "Last name is required",
    }),
    phone: Joi.string().allow("", null).optional(),
    gender: Joi.string().valid("", "Male", "Female", "Other").optional(),
    referredBy: Joi.string().allow("", null).optional(),
  }),
};

const userSignupVerify = {
  body: Joi.object().keys({
    email: Joi.string().trim().lowercase().email().required().messages({
      "string.base": "Email must be a string",
      "string.email": "Email must be a valid email address",
      "string.empty": "Email is required",
      "any.required": "Email is required",
    }),
    otp: Joi.alternatives()
      .try(Joi.number(), Joi.string().pattern(/^\d{6}$/))
      .required()
      .messages({
        "any.required": "OTP is required",
      }),
    firstName: Joi.string().trim().allow("").optional(),
    lastName: Joi.string().trim().allow("").optional(),
    fcmToken: Joi.string().allow("", null).optional(),
    deviceId: Joi.string().allow("", null).optional(),
  }),
};

const userLogin = {
  body: Joi.object().keys({
    email: Joi.string().trim().lowercase().email().required().messages({
      "string.base": "Email must be a string",
      "string.email": "Email must be a valid email address",
      "string.empty": "Email is required",
      "any.required": "Email is required",
    }),
  }),
};

const verifyOtp = {
  body: Joi.object().keys({
    email: Joi.string().trim().lowercase().email().required().messages({
      "string.base": "Email must be a string",
      "string.email": "Email must be a valid email address",
      "string.empty": "Email is required",
      "any.required": "Email is required",
    }),
    fcmToken: Joi.string().allow("", null).optional().default("noToken"),
    otp: Joi.alternatives()
      .try(Joi.number(), Joi.string().pattern(/^\d{6}$/))
      .required()
      .messages({
        "any.required": "OTP is required",
      }),
    deviceId: Joi.string().allow("", null).optional(),
  }),
};

const resendOtp = {
  body: Joi.object().keys({
    email: Joi.string().email().required().messages({
      "string.base": "Email must be a string",
      "string.email": "Email must be a valid email address",
      "string.empty": "Email is required",
      "any.required": "Email is required",
    }),
  }),
};

const updateProfile = {
  body: Joi.object().keys({
    firstName: Joi.string().required().messages({
      "string.base": "First name must be a string",
      "string.empty": "First name is required",
      "any.required": "First name is required",
    }),
    lastName: Joi.string().required().messages({
      "string.base": "Last name must be a string",
      "string.empty": "Last name is required",
      "any.required": "Last name is required",
    }),
    email: Joi.string().email().required().messages({
      "string.base": "Email must be a string",
      "string.email": "Email must be a valid email",
      "string.empty": "Email is required",
      "any.required": "Email is required",
    }),
    gender: Joi.string().valid("Male", "Female", "Other").required().messages({
      "string.base": "Gender must be a string",
      "any.only": "Gender must be one of the following: Male, Female",
      "string.empty": "Gender is required",
      "any.required": "Gender is required",
    }),
  }),
};

const addAddress = {
  body: Joi.object().keys({
    area: Joi.string().required().label("Area"),
    landmark: Joi.string().required().label("Landmark"),
    addressTitle: Joi.string().required().label("Address Title"),
    addressType: Joi.string().required().label("Address Type"),
    zipCode: Joi.string()
      .pattern(/^[0-9]{5,6}$/)
      .required()
      .label("Zip Code"),
  }),
};

const updateAddress = {
  body: Joi.object().keys({
    area: Joi.string().required().label("Area"),
    landmark: Joi.string().required().label("Landmark"),
    addressTitle: Joi.string().required().label("Address Title"),
    addressType: Joi.string().required().label("Address Type"),
    zipCode: Joi.string()
      .pattern(/^[0-9]{5,6}$/)
      .required()
      .label("Zip Code"),
  }),
};

const deleteAddress = {
  params: Joi.object().keys({
    addressId: Joi.string().hex().length(24).required(),
  }),
};

export {
  userSignup,
  userSignupVerify,
  userLogin,
  verifyOtp,
  resendOtp,
  updateProfile,
  addAddress,
  updateAddress,
  deleteAddress,
};
