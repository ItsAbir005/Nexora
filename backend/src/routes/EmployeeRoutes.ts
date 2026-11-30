import express from "express";
import { AuthenticateMiddleware, authorize } from "../middlewares/AuthMiddleware.js";
import {
  applyLeave, getEmpProjects, getLeaves, getEmpTasks,
  updateEmpTaskStatus, getEmpDashboardStats,
} from "../Controllers/EmpController.js";
import { schemas, validateBody } from "../middlewares/RequestValidation.js";

const router = express.Router();

router.get("/getEmpProject", AuthenticateMiddleware, authorize("EMPLOYEE", "ADMIN", "MANAGER"), getEmpProjects);
router.post("/applyLeave", AuthenticateMiddleware, validateBody(schemas.applyLeave), applyLeave);
router.get("/getLeaves", AuthenticateMiddleware, getLeaves);
router.get("/emp-tasks", AuthenticateMiddleware, authorize("EMPLOYEE", "ADMIN", "MANAGER"), getEmpTasks);
router.patch("/emp-task-status/:taskId", AuthenticateMiddleware, authorize("EMPLOYEE", "ADMIN", "MANAGER"), updateEmpTaskStatus);
router.get("/emp-dashboard-stats", AuthenticateMiddleware, authorize("EMPLOYEE", "ADMIN", "MANAGER"), getEmpDashboardStats);

export default router;
