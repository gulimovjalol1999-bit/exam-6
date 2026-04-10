import { Response, NextFunction } from 'express';
import { User } from '../models';
import { AuthRequest } from '../types';
import { AppError, sendSuccess, sendNoContent } from '../utils/response';
import { parsePagination, buildPaginatedResult } from '../utils/pagination';
import { logger } from '../utils/logger';

// ─── GET /users/profile ──────────────────────────────────────────────────────
export const getProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findByPk(req.user!.id, {
      attributes: { exclude: ['password', 'refreshToken'] },
    });
    if (!user) throw new AppError('User not found', 404);
    sendSuccess(res, user, 'Profile retrieved');
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /users/profile ────────────────────────────────────────────────────
export const updateProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findByPk(req.user!.id);
    if (!user) throw new AppError('User not found', 404);

    const { firstName, lastName, phone, avatar, address } = req.body;

    await user.update({
      ...(firstName !== undefined && { firstName }),
      ...(lastName !== undefined && { lastName }),
      ...(phone !== undefined && { phone }),
      ...(avatar !== undefined && { avatar }),
      ...(address !== undefined && { address }),
    });

    sendSuccess(res, user.toSafeObject(), 'Profile updated successfully');
  } catch (err) {
    next(err);
  }
};

// ─── GET /admin/users ────────────────────────────────────────────────────────
export const getAllUsers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const options = parsePagination(req.query as any, 'createdAt');
    const { count, rows } = await User.findAndCountAll({
      attributes: { exclude: ['password', 'refreshToken'] },
      order: [[options.sortBy, options.sortOrder]],
      limit: options.limit,
      offset: options.offset,
    });

    sendSuccess(res, buildPaginatedResult(rows, count, options), 'Users retrieved');
  } catch (err) {
    next(err);
  }
};

// ─── GET /admin/users/:id ────────────────────────────────────────────────────
export const getUserById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password', 'refreshToken'] },
    });
    if (!user) throw new AppError('User not found', 404);
    sendSuccess(res, user, 'User retrieved');
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /admin/users/:id ─────────────────────────────────────────────────
export const deleteUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.params.id === req.user!.id) {
      throw new AppError('You cannot delete your own account', 400);
    }

    const user = await User.findByPk(req.params.id);
    if (!user) throw new AppError('User not found', 404);

    // Soft delete — deactivate instead of destroy
    await user.update({ isActive: false, refreshToken: null });
    logger.info(`User deactivated by admin: ${req.params.id}`);

    sendSuccess(res, null, 'User deactivated successfully');
  } catch (err) {
    next(err);
  }
};
