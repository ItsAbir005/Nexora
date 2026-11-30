import express from "express";
import { AuthenticateMiddleware, authorize } from "../middlewares/AuthMiddleware.js";
import { getHRLeaves, updateLeaveStatus, getHrDashboardStats } from "../Controllers/HRControllers.js";
import { schemas, validateBody } from "../middlewares/RequestValidation.js";

const router = express.Router();

router.get("/getHRLeave", AuthenticateMiddleware, authorize("ADMIN", "HR"), getHRLeaves);
router.post("/updateLeaveStatus", AuthenticateMiddleware, authorize("ADMIN", "HR"), validateBody(schemas.hrLeaveDecision), updateLeaveStatus);
router.get("/hr-dashboard-stats", AuthenticateMiddleware, authorize("ADMIN", "HR"), getHrDashboardStats);

export default router;
