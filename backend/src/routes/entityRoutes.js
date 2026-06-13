import express from 'express';
import {
  listEntities,
  filterEntities,
  createEntity,
  updateEntity,
  deleteEntity,
} from '../controllers/entityController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Apply auth protection middleware to all entity operations
router.use(protect);

router.route('/:entityName')
  .get(listEntities)
  .post(createEntity);

router.post('/:entityName/filter', filterEntities);

router.route('/:entityName/:id')
  .put(updateEntity)
  .delete(deleteEntity);

export default router;
