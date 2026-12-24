import { Router } from 'express';
import { validate } from '../../shared/middlewares/validate';
import { asyncHandler } from '../../shared/middlewares/asyncHandler';
import { chatRequestSchema, greetingRequestSchema } from './chat.schema';
import * as chatController from './chat.controller';

const router = Router();

router.post(
  '/',
  validate({ body: chatRequestSchema }),
  asyncHandler(chatController.chat)
);

router.post(
  '/greeting',
  validate({ body: greetingRequestSchema }),
  asyncHandler(chatController.greeting)
);

export default router;
