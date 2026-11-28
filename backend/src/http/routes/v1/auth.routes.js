import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { validate } from '../../middlewares/validate.js';
import { rateLimit } from '../../middlewares/rate-limit.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { security } from '../../../config/security.js';
import { authController } from '../../../modules/auth/auth.controller.js';
import { registerSchema, verifyEmailSchema, resendVerificationSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, logoutAllSchema } from '../../validators/auth.schemas.js';

const r = Router();
const rl = security.rateLimits;

r.get('/csrf', asyncHandler(authController.csrf));
r.post('/register', rateLimit({ scope: 'ip', keyFn: (req) => req.ip, ...rl.registerIp }), validate({ body: registerSchema }), asyncHandler(authController.register));
r.post('/verify-email', validate({ body: verifyEmailSchema }), asyncHandler(authController.verifyEmail));
r.post('/resend-verification', validate({ body: resendVerificationSchema }), asyncHandler(authController.resendVerification));
r.post('/login',
  rateLimit({ scope: 'ip', keyFn: (req) => `login-ip:${req.ip}`, ...rl.loginIp }),
  rateLimit({ scope: 'account', keyFn: (req) => `login-account:${String(req.body?.email||'').toLowerCase()}`, windowMs: rl.loginAccount.windowMs, max: rl.loginAccount.max, lockMs: rl.loginAccount.lockMs }),
  validate({ body: loginSchema }),
  asyncHandler(authController.login)
);
r.post('/logout', requireAuth, asyncHandler(authController.logout));
r.post('/logout-all', requireAuth, validate({ body: logoutAllSchema }), asyncHandler(authController.logoutAll));
r.post('/forgot-password',
  rateLimit({ scope: 'ip', keyFn: (req) => `forgot-ip:${req.ip}`, ...rl.forgotPassword }),
  rateLimit({ scope: 'account', keyFn: (req) => `forgot-account:${String(req.body?.email||'').toLowerCase()}`, ...rl.forgotPassword }),
  validate({ body: forgotPasswordSchema }),
  asyncHandler(authController.forgotPassword)
);
r.post('/reset-password', validate({ body: resetPasswordSchema }), asyncHandler(authController.resetPassword));
r.get('/session', requireAuth, asyncHandler(authController.session));

export default r;
