import { Request, Response, NextFunction } from 'express';
import { User } from '../models';
import { AuthRequest, UserRole } from '../types';
import { generateTokenPair, verifyRefreshToken } from '../utils/jwt';
import { AppError, sendSuccess, sendCreated, sendError } from '../utils/response';
import { logger } from '../utils/logger';

// ─── POST /auth/register ─────────────────────────────────────────────────────
export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { username, email, password, firstName, lastName } = req.body;

    const existing = await User.findOne({ where: { email } });
    if (existing) throw new AppError('Email already registered', 409);

    const existingUsername = await User.findOne({ where: { username } });
    if (existingUsername) throw new AppError('Username already taken', 409);

    const user = await User.create({
      username,
      email,
      password,
      firstName: firstName || null,
      lastName: lastName || null,
      role: UserRole.USER,
    });

    const payload = { id: user.id, email: user.email, role: user.role };
    const { accessToken, refreshToken } = generateTokenPair(payload);

    await user.update({ refreshToken });

    logger.info(`New user registered: ${email}`);

    sendCreated(res, {
      user: user.toSafeObject(),
      accessToken,
      refreshToken,
    }, 'Account created successfully');
  } catch (err) {
    next(err);
  }
};

// ─── POST /auth/login ────────────────────────────────────────────────────────
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ where: { email } });
    if (!user) throw new AppError('Invalid email or password', 401);
    if (!user.isActive) throw new AppError('Account is deactivated. Contact support.', 403);

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) throw new AppError('Invalid email or password', 401);

    const payload = { id: user.id, email: user.email, role: user.role };
    const { accessToken, refreshToken } = generateTokenPair(payload);

    await user.update({ refreshToken });

    logger.info(`User logged in: ${email}`);

    sendSuccess(res, {
      user: user.toSafeObject(),
      accessToken,
      refreshToken,
    }, 'Login successful');
  } catch (err) {
    next(err);
  }
};

// ─── POST /auth/refresh ──────────────────────────────────────────────────────
export const refreshToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { refreshToken: token } = req.body;

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      throw new AppError('Invalid or expired refresh token', 401);
    }

    const user = await User.findOne({
      where: { id: payload.id, refreshToken: token, isActive: true },
    });
    if (!user) throw new AppError('Invalid refresh token', 401);

    const newPayload = { id: user.id, email: user.email, role: user.role };
    const { accessToken, refreshToken: newRefreshToken } = generateTokenPair(newPayload);

    await user.update({ refreshToken: newRefreshToken });

    sendSuccess(res, { accessToken, refreshToken: newRefreshToken }, 'Tokens refreshed');
  } catch (err) {
    next(err);
  }
};

// ─── POST /auth/logout ───────────────────────────────────────────────────────
export const logout = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.id;
    await User.update({ refreshToken: null }, { where: { id: userId } });
    logger.info(`User logged out: ${userId}`);
    sendSuccess(res, null, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
};

// ─── GET /auth/me ────────────────────────────────────────────────────────────
export const getMe = async (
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
