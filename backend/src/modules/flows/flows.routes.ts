import { Router } from 'express';
import { validate } from '../../shared/middlewares/validate';
import { asyncHandler } from '../../shared/middlewares/asyncHandler';
import {
  createFlowSchema,
  updateFlowSchema,
  reorderFlowsSchema,
  generateTriggerSchema,
  testTriggerSchema,
  previewResponseSchema,
} from './flows.schema';
import * as ctrl from './flows.controller';

const router = Router({ mergeParams: true });

router.get('/', asyncHandler(ctrl.list));
router.post('/', validate({ body: createFlowSchema }), asyncHandler(ctrl.create));
router.post('/reorder', validate({ body: reorderFlowsSchema }), asyncHandler(ctrl.reorder));
router.post(
  '/preview-response',
  validate({ body: previewResponseSchema }),
  asyncHandler(ctrl.previewResponse)
);

// Flow stats (all flows for project) — must be before /:id so "stats" is not treated as an ID
router.get('/stats', asyncHandler(ctrl.stats));

router.get('/:id', asyncHandler(ctrl.get));
router.put('/:id', validate({ body: updateFlowSchema }), asyncHandler(ctrl.update));
router.delete('/:id', asyncHandler(ctrl.remove));
router.patch('/:id/toggle', asyncHandler(ctrl.toggle));
router.post('/:id/duplicate', asyncHandler(ctrl.duplicate));

// Phase 2: AI features
router.post(
  '/:id/generate-trigger',
  validate({ body: generateTriggerSchema }),
  asyncHandler(ctrl.generateTrigger)
);
router.post(
  '/:id/test-trigger',
  validate({ body: testTriggerSchema }),
  asyncHandler(ctrl.testTrigger)
);

export default router;
