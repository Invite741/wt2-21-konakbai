import { Router } from 'express';
import * as pages from '../controllers/pages.controller.js';

const router = Router();

router.get('/', pages.home);
router.get('/about', pages.about);

export default router;
