import app from './app/app.js';
import { env } from './config/env.js';
import { logger } from './http/middlewares/logger.js';
import { runOutboxDispatcher } from './workers/outbox-dispatcher.js';

runOutboxDispatcher();

app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'Server started');
});
