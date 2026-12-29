import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { modelsRouter } from './openai.routes.js';


export const router = Router();
router.use('/health', healthRouter);        // public
router.use('/', modelsRouter);           // /v1/models, /api/service-call, /health/upstream -  public na localhost only (behing fiorewall)
