import express from "express";
import { AuthenticateMiddleware, authorize } from "../middlewares/AuthMiddleware.js";
import {
  addDepartment, addProject, deleteProject, getDashboardStats,
  getDepartment, getEmployee, getProject, updateEmployee,
} from "../Controllers/AdminComtroller.js";

const router = express.Router();

router.post("/addDepartment", AuthenticateMiddleware, authorize("ADMIN"), addDepartment);
router.get("/getDepartment", AuthenticateMiddleware, authorize("ADMIN"), getDepartment);
router.get("/getEmployee", AuthenticateMiddleware, authorize("ADMIN", "HR", "MANAGER"), getEmployee);
router.put("/updateEmployee/:employeeId", AuthenticateMiddleware, authorize("ADMIN"), updateEmployee);
router.post("/addProject", AuthenticateMiddleware, authorize("ADMIN"), addProject);
router.get("/getProject", AuthenticateMiddleware, authorize("ADMIN", "HR", "MANAGER"), getProject);
router.get("/dashboard-stats", AuthenticateMiddleware, authorize("ADMIN"), getDashboardStats);
router.delete("/deleteProject/:projectId", AuthenticateMiddleware, authorize("ADMIN"), deleteProject);

export default router;
