import express from 'express';
import { AuthenticateMiddleware, authorize } from '../middlewares/AuthMiddleware.js';
import { addDepartment, addProject, deleteProject, getDashboardStats, getDepartment, getEmployee, getProject, updateEmployee } from '../Controllers/AdminComtroller.js';
import { applyLeave, getEmpProjects, getLeaves, getEmpTasks, updateEmpTaskStatus, getEmpDashboardStats } from '../Controllers/EmpController.js';
import { getHRLeaves, updateLeaveStatus, getHrDashboardStats } from '../Controllers/HRControllers.js';
import { getManagerProjects, addProjectMember, updateProjectStatus, getManagerDashboardStats, getManagerLeaves, updateManagerLeaveStatus, getManagerTasks, createTask, updateTaskStatus, deleteTask, getProjectMembers } from '../Controllers/ManagerController.js';
import { getTaskComments, addComment, deleteComment } from '../Controllers/CommentController.js';
import { schemas, validateBody } from '../middlewares/RequestValidation.js';


const router = express.Router();

router.post('/addDepartment', AuthenticateMiddleware, authorize('ADMIN'), addDepartment);
router.get('/getDepartment', AuthenticateMiddleware, authorize('ADMIN'), getDepartment);
router.get('/getEmployee', AuthenticateMiddleware, authorize('ADMIN'), getEmployee);
router.put('/updateEmployee/:employeeId', AuthenticateMiddleware, authorize('ADMIN'), updateEmployee);
router.post('/addProject', AuthenticateMiddleware, authorize('ADMIN'), addProject);
router.get('/getProject',AuthenticateMiddleware,getProject);
router.get('/dashboard-stats', AuthenticateMiddleware, authorize('ADMIN'), getDashboardStats);
router.delete('/deleteProject/:projectId', AuthenticateMiddleware, authorize('ADMIN'), deleteProject);

router.get('/getEmpProject',AuthenticateMiddleware,getEmpProjects);
router.post('/applyLeave', AuthenticateMiddleware, validateBody(schemas.applyLeave), applyLeave);
router.get('/getLeaves',AuthenticateMiddleware, getLeaves);

router.get('/getHRLeave',AuthenticateMiddleware,authorize('ADMIN', 'HR'), getHRLeaves);
router.post('/updateLeaveStatus', AuthenticateMiddleware, authorize('ADMIN', 'HR'), validateBody(schemas.hrLeaveDecision), updateLeaveStatus);
router.get('/hr-dashboard-stats', AuthenticateMiddleware, authorize('ADMIN', 'HR'), getHrDashboardStats);

//====================== MANAGER ======================//
router.get('/manager-dashboard-stats', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), getManagerDashboardStats);
router.get('/manager-projects', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), getManagerProjects);
router.post('/manager-project/:projectId/members', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), addProjectMember);
router.put('/manager-project/:projectId/status', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), updateProjectStatus);
router.get('/manager-leaves', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), getManagerLeaves);
router.put('/manager-leave-status', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), validateBody(schemas.leaveDecision), updateManagerLeaveStatus);

router.get('/manager-tasks', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), getManagerTasks);
router.post('/manager-task', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), createTask);
router.put('/manager-task/:taskId', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), updateTaskStatus);
router.delete('/manager-task/:taskId', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), deleteTask);
router.get('/manager-project/:projectId/members', AuthenticateMiddleware, authorize('MANAGER', 'ADMIN'), getProjectMembers);

router.get('/emp-tasks', AuthenticateMiddleware, authorize('EMPLOYEE', 'ADMIN', 'MANAGER'), getEmpTasks);
router.patch('/emp-task-status/:taskId', AuthenticateMiddleware, authorize('EMPLOYEE', 'ADMIN', 'MANAGER'), updateEmpTaskStatus);
router.get('/emp-dashboard-stats', AuthenticateMiddleware, authorize('EMPLOYEE', 'ADMIN', 'MANAGER'), getEmpDashboardStats);

// ====================== COMMENTS ======================//
router.get('/task/:taskId/comments', AuthenticateMiddleware, getTaskComments);
router.post('/task/:taskId/comment', AuthenticateMiddleware, addComment);
router.delete('/task-comment/:commentId', AuthenticateMiddleware, deleteComment);

export default router;