import express from "express";
import { AuthenticateMiddleware, authorize } from "../middlewares/AuthMiddleware.js";
import {
  getManagerProjects, addProjectMember, updateProjectStatus,
  getManagerDashboardStats, getManagerLeaves, updateManagerLeaveStatus,
  getManagerTasks, createTask, updateTaskStatus, deleteTask, getProjectMembers,
} from "../Controllers/ManagerController.js";
import { schemas, validateBody } from "../middlewares/RequestValidation.js";

const router = express.Router();

router.get("/manager-dashboard-stats", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), getManagerDashboardStats);
router.get("/manager-projects", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), getManagerProjects);
router.post("/manager-project/:projectId/members", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), addProjectMember);
router.put("/manager-project/:projectId/status", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), updateProjectStatus);
router.get("/manager-leaves", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), getManagerLeaves);
router.put("/manager-leave-status", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), validateBody(schemas.leaveDecision), updateManagerLeaveStatus);
router.get("/manager-tasks", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), getManagerTasks);
router.post("/manager-task", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), createTask);
router.put("/manager-task/:taskId", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), updateTaskStatus);
router.delete("/manager-task/:taskId", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), deleteTask);
router.get("/manager-project/:projectId/members", AuthenticateMiddleware, authorize("MANAGER", "ADMIN"), getProjectMembers);

export default router;
