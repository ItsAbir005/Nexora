import express from "express";
import { AuthenticateMiddleware } from "../middlewares/AuthMiddleware.js";
import { getTaskComments, addComment, deleteComment } from "../Controllers/CommentController.js";

const router = express.Router();

router.get("/task/:taskId/comments", AuthenticateMiddleware, getTaskComments);
router.post("/task/:taskId/comment", AuthenticateMiddleware, addComment);
router.delete("/task-comment/:commentId", AuthenticateMiddleware, deleteComment);

export default router;
