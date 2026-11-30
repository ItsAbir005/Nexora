import express from "express";
import adminRouter from "./AdminRoutes.js";
import employeeRouter from "./EmployeeRoutes.js";
import hrRouter from "./HRRoutes.js";
import managerRouter from "./ManagerRoutes.js";
import commentRouter from "./CommentRoutes.js";

const router = express.Router();

// Keep the established /api/admin prefix and endpoint paths stable while
// separating each role's route declarations into focused modules.
router.use(adminRouter);
router.use(employeeRouter);
router.use(hrRouter);
router.use(managerRouter);
router.use(commentRouter);

export default router;
