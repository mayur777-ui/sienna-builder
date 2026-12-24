import { Router } from 'express';
import { asyncHandler } from '../../shared/middlewares/asyncHandler';
import * as ctrl from './conversations.controller';

const router = Router({ mergeParams: true });

router.get('/', asyncHandler(ctrl.list));
router.get('/:sessionId/messages', asyncHandler(ctrl.getMessages));
router.delete('/:sessionId', asyncHandler(ctrl.reset));

// Phase 3: Reclassification
router.post(
  '/:sessionId/messages/:messageId/reclassify',
  asyncHandler(ctrl.reclassify)
);

export default router;
