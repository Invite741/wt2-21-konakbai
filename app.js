import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { logger } from './middlewares/logger.js';
import { locals } from './middlewares/locals.js';
import { notFound } from './middlewares/not-found.js';
import { errorHandler } from './middlewares/error-handler.js';
import pagesRoutes from './routes/pages.routes.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(ROOT, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(ROOT, 'public')));
app.use(locals);

app.use(logger(process.env.NODE_ENV === 'test' ? () => {} : undefined));

app.use('/', pagesRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
