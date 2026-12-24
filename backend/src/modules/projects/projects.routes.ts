import { Router } from 'express';
import { validate } from '../../shared/middlewares/validate';
import { asyncHandler } from '../../shared/middlewares/asyncHandler';
import {
  createProjectSchema,
  updateProjectSchema,
  addEndpointSchema,
  updateEndpointSchema,
} from './projects.schema';
import * as ctrl from './projects.controller';

const router = Router();

// Project CRUD
router.get('/', asyncHandler(ctrl.list));
router.post('/', validate({ body: createProjectSchema }), asyncHandler(ctrl.create));
router.get('/:id', asyncHandler(ctrl.get));
router.put('/:id', validate({ body: updateProjectSchema }), asyncHandler(ctrl.update));
router.delete('/:id', asyncHandler(ctrl.remove));

// AI connection test
router.post('/:id/test-connection', asyncHandler(ctrl.testConnection));

// Endpoints CRUD
router.post('/:id/endpoints', validate({ body: addEndpointSchema }), asyncHandler(ctrl.addEndpoint));
router.put('/:id/endpoints/:endpointId', validate({ body: updateEndpointSchema }), asyncHandler(ctrl.updateEndpoint));
router.delete('/:id/endpoints/:endpointId', asyncHandler(ctrl.deleteEndpoint));

// Phase 2: Discover endpoint fields
router.post('/:id/endpoints/:endpointId/discover', asyncHandler(ctrl.discoverEndpoint));

// Phase 2: Dashboard + Suggestions
router.get('/:id/dashboard', asyncHandler(ctrl.dashboard));
router.get('/:id/suggestions', asyncHandler(ctrl.suggestions));

// Phase 3: Export / Import
router.get('/:id/export', asyncHandler(ctrl.exportProject));
router.post('/import', asyncHandler(ctrl.importProject));

export default router;
