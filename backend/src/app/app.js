import express from 'express';
import cookieParser from 'cookie-parser';
import { requestId } from '../http/middlewares/requestId.js';
import { requestLogger } from '../http/middlewares/logger.js';
import { securityHeaders, securityHeadersCustom } from '../http/middlewares/securityHeaders.js';
import { corsMiddleware } from '../http/middlewares/cors.js';
import { jsonBodyParser, urlencodedBodyParser } from '../http/middlewares/bodyLimit.js';
import { errorHandler } from '../http/middlewares/errorHandler.js';
import { notFound } from '../http/middlewares/notFound.js';
import { sessionMiddleware } from '../http/middlewares/session.js';
import { csrfProtection } from '../http/middlewares/csrf.js';
import healthRoutes from '../http/routes/health.routes.js';
import v1Routes from '../http/routes/v1/index.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(requestId);
app.use(requestLogger);
app.use(securityHeaders);
app.use(securityHeadersCustom);
app.use(corsMiddleware);
app.use(cookieParser());
app.use(jsonBodyParser);
app.use(urlencodedBodyParser);
app.use(sessionMiddleware);
app.use(csrfProtection);

app.use('/', healthRoutes);
app.use('/api/v1', v1Routes);

app.use(notFound);
app.use(errorHandler);

export default app;
