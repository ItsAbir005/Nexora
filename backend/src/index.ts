import express from 'express';
import dotenv from 'dotenv';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import http from 'http';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { Server } from 'socket.io';

import router from './routes/AuthRoute.js';
import router1 from './routes/AdminRoute.js';
import stripeRouter from './routes/StripeRoute.js';
import notificationRouter from './routes/NotificationRoute.js';
import { startCronJobs } from './workflows/cron.js';
import { initWorkflowEngine } from './workflows/engine.js';
import { SocketAuth } from './middlewares/SocketAuth.js';
import errorMiddleware from './middlewares/errorMiddleware.js';
import config from './config/config.js';
import prisma from './utils/client.js';
import { withTenantContext } from './utils/tenantContext.js';
import { Request, Response, NextFunction } from 'express';
import { Socket } from 'socket.io';

dotenv.config();

const PORT = config.port;
const app = express();

// Security and Performance Middlewares
app.use(helmet());
app.use(compression());

// ── Raw body ONLY for Stripe webhook (must come before express.json) ──────────
app.use('/api/stripe/webhook', express.raw({ type: 'application/json' }));

// Global Rate Limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.API_RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many requests from this IP, please try again after 15 minutes',
});
app.use('/api/', limiter);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || config.frontendUrls.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin is not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
}));

app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

if (config.env === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

/* ======================
   BASIC ROUTE
====================== */
app.get('/', (req: Request, res: Response) => {
  res.status(200).json({ status: 'healthy', message: 'HRM API Server' });
});

/* ======================
   SOCKET.IO SETUP
====================== */
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: config.frontendUrls,
    credentials: true,
  },
});

// Initialize the Workflow Engine with the Socket.io Server instance
initWorkflowEngine(io);

// Start Background Cron Jobs
startCronJobs();

// Attach io to ALL requests — must be before route registrations
app.use((req: Request, res: Response, next: NextFunction) => {
  (req as any).io = io;
  next();
});

// Socket auth
io.use(SocketAuth);

/* ======================
   ROUTES
====================== */
app.use('/api/auth', router);
app.use('/api/admin', router1);
app.use('/api/stripe', stripeRouter);
app.use('/api/notifications', notificationRouter);

// Standard Error Handler (Always last)
app.use(errorMiddleware);

/* ======================
   SOCKET EVENTS
====================== */
io.on('connection', (socket: Socket) => {
  const userId = (socket as any).user?.employeeId || (socket as any).user?.tenantId;
  
  if (userId) {
    socket.join(userId);
    if (config.env === 'development') {
      console.log(`🟢 Socket ${socket.id} joined personal room: ${userId}`);
    }
  } else if (config.env === 'development') {
    console.log('🟡 Socket connected without valid user:', socket.id);
  }

  // Clients must provide a Room.id. Never trust a client-supplied room name.
  socket.on('join-room', async (roomId: unknown, acknowledge?: (result: { ok: boolean; message?: string }) => void) => {
    const reply = (result: { ok: boolean; message?: string }) => {
      if (typeof acknowledge === 'function') acknowledge(result);
    };
    const user = (socket as any).user as { tenantId?: string; employeeId?: string; role?: string } | undefined;

    if (typeof roomId !== 'string' || roomId.length === 0 || roomId.length > 128 || !user?.tenantId) {
      reply({ ok: false, message: 'Invalid room request' });
      return;
    }

    try {
      const employeeAccess = user.employeeId
        ? {
            OR: [
              { managerId: user.employeeId },
              { members: { some: { id: user.employeeId } } },
            ],
          }
        : user.role === 'ADMIN'
          ? {}
          : null;

      if (employeeAccess === null) {
        reply({ ok: false, message: 'Forbidden' });
        return;
      }

      const room = await withTenantContext(prisma, user.tenantId, (tx) =>
        tx.room.findFirst({
          where: {
            id: roomId,
            project: {
              tenantId: user.tenantId,
              ...employeeAccess,
            },
          },
          select: { id: true },
        }),
      );

      if (!room) {
        reply({ ok: false, message: 'Room not found or access denied' });
        return;
      }

      await socket.join(room.id);
      reply({ ok: true });
      if (config.env === 'development') {
        console.log(`🔷 Socket ${socket.id} joined authorized room: ${room.id}`);
      }
    } catch (error) {
      console.error('Socket room authorization failed:', error);
      reply({ ok: false, message: 'Unable to join room' });
    }
  });

  socket.on('leave-room', (roomName: string) => {
    socket.leave(roomName);
    if (config.env === 'development') {
      console.log(`🔶 Socket ${socket.id} left room: ${roomName}`);
    }
  });

  socket.on('disconnect', () => {
    if (config.env === 'development') {
      console.log(`🔴 Socket disconnected: ${socket.id} (User: ${userId || 'Unknown'})`);
    }
  });
});

/* ======================
   SERVER START & GRACEFUL SHUTDOWN
====================== */
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT} in ${config.env} mode`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => { console.log('HTTP server closed'); process.exit(0); });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  server.close(() => { console.log('HTTP server closed'); process.exit(0); });
});
