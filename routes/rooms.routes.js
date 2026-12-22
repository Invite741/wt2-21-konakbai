import { Router } from 'express';
import * as rooms from '../controllers/rooms.controller.js';
import { validate } from '../middlewares/validate.js';
import { loadItem } from '../middlewares/load-item.js';
import { roomSchema, listQuerySchema } from '../models/room.schema.js';

const router = Router();
const validateForm = validate(roomSchema, { view: 'rooms/form' });

router.get('/', validate(listQuerySchema, { source: 'query' }), rooms.list);
router.get('/new', rooms.newForm);
router.post('/', validateForm, rooms.create);
router.get('/:id', loadItem, rooms.show);
router.get('/:id/edit', loadItem, rooms.editForm);
router.post('/:id', loadItem, validateForm, rooms.update);
router.post('/:id/delete', loadItem, rooms.remove);

export default router;
