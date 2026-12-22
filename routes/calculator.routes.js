import { Router } from 'express';
import * as calculator from '../controllers/calculator.controller.js';

const router = Router();

router.get('/', calculator.prepareForm, calculator.page);

export default router;
