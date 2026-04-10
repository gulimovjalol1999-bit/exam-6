import { Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt';
import { AppError, sendError } from '../utils/response';
import { AuthRequest, UserRole } from '../types';
import { User } from '../models';

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      sendError(res, 'Access token required', 401);
      return;
    }

    const token = authHeader.split(' ')[1];
    const payload = verifyAccessToken(token);

    // Verify user still exists and is active
    const user = await User.findOne({
      where: { id: payload.id, isActive: true },
      attributes: ['id', 'email', 'role', 'isActive'],
    });

    if (!user) {
      sendError(res, 'User no longer exists or is inactive', 401);
      return;
    }

    req.user = { id: payload.id, email: payload.email, role: payload.role };
    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      sendError(res, 'Access token expired', 401);
    } else if (err.name === 'JsonWebTokenError') {
      sendError(res, 'Invalid access token', 401);
    } else {
      next(err);
    }
  }
};

export const authorize =
  (...roles: UserRole[]) =>
  (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendError(res, 'Not authenticated', 401);
      return;
    }
    if (!roles.includes(req.user.role)) {
      sendError(res, 'Insufficient permissions', 403);
      return;
    }
    next();
  };

export const adminOnly = authorize(UserRole.ADMIN);
