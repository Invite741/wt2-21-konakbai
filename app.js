import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { logger } from './middlewares/logger.js';
import { locals } from './middlewares/locals.js';
import { notFound } from './middlewares/not-found.js';
import { errorHandler } from './middlewares/error-handler.js';
import pagesRoutes from './routes/pages.routes.js';
import roomsRoutes from './routes/rooms.routes.js';
import calculatorRoutes from './routes/calculator.routes.js';
import apiRoutes from './routes/api.routes.js';
import { ROOM_TYPES, AMENITIES, SORT_FIELDS, LIMITS } from './models/room.schema.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(ROOT, 'views'));
app.locals.ROOM_TYPES = ROOM_TYPES;
app.locals.AMENITIES = AMENITIES;
app.locals.SORT_FIELDS = SORT_FIELDS;
app.locals.LIMITS = LIMITS;
app.locals.kzt = (value) => `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)} KZT`;

app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(ROOT, 'public')));
app.use(locals);

app.use(logger(process.env.NODE_ENV === 'test' ? () => {} : undefined));

app.use('/', pagesRoutes);
app.use('/rooms', roomsRoutes);
app.use('/calculator', calculatorRoutes);
app.use('/api', apiRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
