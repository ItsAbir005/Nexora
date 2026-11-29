import express from 'express';
import {
  register,
  login,
  addEmployee,
  setEmployeePassword,
  employeeLogin,
  getMe,
  updateMe,
  changePassword,
  logout,
  registerEmployeesBulk,
  inviteHRManager,
  HRInviteEmployee,
  uploadProfilePic,
} from '../Controllers/AuthController.js';
import { AuthenticateMiddleware, authorize } from '../middlewares/AuthMiddleware.js';
import { uploadImage } from '../utils/cloudinary.js';
import { schemas, validateBody } from '../middlewares/RequestValidation.js';

const router = express.Router();

// ── Public ────────────────────────────────────────────────────────────────────
router.post('/register', validateBody(schemas.register), register);
router.post('/login', validateBody(schemas.login), login);
router.post('/employeeLogin', validateBody(schemas.login), employeeLogin);
router.post('/setPassword', validateBody(schemas.setPassword), setEmployeePassword);

// ── Authenticated ─────────────────────────────────────────────────────────────
router.get('/me', AuthenticateMiddleware, getMe);
router.put('/updateMe', AuthenticateMiddleware, updateMe);
router.put('/changePassword', AuthenticateMiddleware, validateBody(schemas.changePassword), changePassword);
router.put('/profile-pic', AuthenticateMiddleware, uploadImage.single('image'), uploadProfilePic);
router.post('/logout', logout);

// ── Admin only ────────────────────────────────────────────────────────────────
router.post('/addEmployee', AuthenticateMiddleware, authorize('ADMIN', 'HR'), addEmployee);
router.post('/addInBulk', AuthenticateMiddleware, authorize('ADMIN'), registerEmployeesBulk);
router.post('/inviteHRManager', AuthenticateMiddleware, authorize('ADMIN'), inviteHRManager);

// ── HR only ──────────────────────────────────────────────────────────────
router.post('/hrInviteEmployee', AuthenticateMiddleware, authorize('HR'), HRInviteEmployee);

export default router;