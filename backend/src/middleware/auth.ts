import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../services/token.service';
import { ApiError } from '../utils/ApiError';
import { UserRole } from '../types';
import { User } from '../models';

/* Extracts and verifies the Bearer access token, attaching req.user. */
export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Missing authorization token');
    }
    const token = header.slice(7);
    const payload = verifyAccessToken(token);

    // Confirm the user still exists & is active (cheap, cached by PK).
    const user = await User.findByPk(payload.sub, {
      attributes: ['id', 'role', 'phone', 'email', 'isActive'],
    });
    if (!user || !user.isActive) throw ApiError.unauthorized('Account not found or disabled');

    req.user = { id: user.id, role: user.role, phone: user.phone ?? undefined, email: user.email ?? undefined };
    next();
  } catch (err) {
    next(err);
  }
}

/* Restricts a route to one or more roles. Use after `authenticate`. */
export function authorize(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(ApiError.unauthorized());
    if (roles.length && !roles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action'));
    }
    next();
  };
}

/* Optional auth - attaches req.user if a valid token is present, else continues
 * anonymously (used for public menu endpoints that personalise when logged in). */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return next();
  try {
    const payload = verifyAccessToken(header.slice(7));
    req.user = { id: payload.sub, role: payload.role };
  } catch {
    /* ignore invalid token for optional routes */
  }
  next();
}
