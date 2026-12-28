import { Router } from 'express';
import * as rooms from '../controllers/rooms.controller.js';
import * as bookings from '../controllers/bookings.controller.js';
import * as reports from '../controllers/reports.controller.js';
import * as external from '../controllers/external.controller.js';
import * as calculator from '../controllers/calculator.controller.js';
import { validate } from '../middlewares/validate.js';
import { loadItem } from '../middlewares/load-item.js';
import { listQuerySchema, roomApiSchema } from '../models/room.schema.js';
import { bookingSchema, holidaysQuerySchema, reportQuerySchema, roomQuerySchema } from '../models/booking.schema.js';

const router = Router();
const query = (schema) => validate(schema, { source: 'query' });

router.get('/rooms', query(listQuerySchema), rooms.apiList);
router.post('/rooms', validate(roomApiSchema), rooms.apiCreate);
router.get('/rooms/:id', query(roomQuerySchema), rooms.apiShow);
router.put('/rooms/:id', loadItem, validate(roomApiSchema), rooms.apiUpdate);
router.delete('/rooms/:id', rooms.apiRemove);

router.get('/rooms/:id/bookings', loadItem, bookings.list);
router.post('/rooms/:id/bookings', loadItem, validate(bookingSchema), bookings.create);

router.get('/reports/room-usage', query(reportQuerySchema), reports.roomUsage);
router.get('/external/holidays', query(holidaysQuerySchema), external.holidays);

router.get('/calculate', calculator.api);

export default router;
