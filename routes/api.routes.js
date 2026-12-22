import { Router } from 'express';
import * as rooms from '../controllers/rooms.controller.js';
import { validate } from '../middlewares/validate.js';
import * as calculator from '../controllers/calculator.controller.js';
import { loadItem } from '../middlewares/load-item.js';
import { listQuerySchema } from '../models/room.schema.js';

const router = Router();

router.get('/rooms', validate(listQuerySchema, { source: 'query' }), rooms.apiList);
router.get('/rooms/:id', loadItem, rooms.apiShow);

router.get('/calculate', calculator.api);

export default router;
