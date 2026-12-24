import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { requestLogger } from './shared/middlewares/requestLogger';
import { errorHandler } from './shared/middlewares/errorHandler';
import chatRoutes from './modules/chat/chat.routes';
import projectRoutes from './modules/projects/projects.routes';
import flowRoutes from './modules/flows/flows.routes';
import conversationRoutes from './modules/conversations/conversations.routes';

export function createApp() {
  const app = express();

  // Behind a reverse proxy (nginx/CDN in prod) trust one hop so req.ip and the
  // rate limiter key on the real client instead of the proxy. Off in dev/tests.
  app.set('trust proxy', env.NODE_ENV === 'production' ? 1 : false);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  app.use('/api/chat', chatRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/projects/:projectId/flows', flowRoutes);
  app.use('/api/projects/:projectId/conversations', conversationRoutes);

  app.use(errorHandler);

  return app;
}
