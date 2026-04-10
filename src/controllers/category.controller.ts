import { Request, Response, NextFunction } from 'express';
import { Category, Product } from '../models';
import { AuthRequest } from '../types';
import { AppError, sendSuccess, sendCreated } from '../utils/response';
import { parsePagination, buildPaginatedResult } from '../utils/pagination';

// ─── GET /categories ─────────────────────────────────────────────────────────
export const getAllCategories = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const options = parsePagination(req.query as any, 'name');
    const { count, rows } = await Category.findAndCountAll({
      where: { isActive: true },
      order: [[options.sortBy, options.sortOrder]],
      limit: options.limit,
      offset: options.offset,
    });
    sendSuccess(res, buildPaginatedResult(rows, count, options), 'Categories retrieved');
  } catch (err) {
    next(err);
  }
};

// ─── GET /categories/:id ─────────────────────────────────────────────────────
export const getCategoryById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) throw new AppError('Category not found', 404);
    sendSuccess(res, category, 'Category retrieved');
  } catch (err) {
    next(err);
  }
};

// ─── POST /admin/categories ──────────────────────────────────────────────────
export const createCategory = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, description, imageUrl, isActive } = req.body;
    const category = await Category.create({
      name, description, imageUrl, isActive,
      slug: ''
    });
    sendCreated(res, category, 'Category created');
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /admin/categories/:id ─────────────────────────────────────────────
export const updateCategory = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) throw new AppError('Category not found', 404);

    const { name, description, imageUrl, isActive } = req.body;
    await category.update({
      ...(name !== undefined && { name }),
      ...(description !== undefined && { description }),
      ...(imageUrl !== undefined && { imageUrl }),
      ...(isActive !== undefined && { isActive }),
    });

    sendSuccess(res, category, 'Category updated');
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /admin/categories/:id ────────────────────────────────────────────
export const deleteCategory = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) throw new AppError('Category not found', 404);

    const productCount = await Product.count({ where: { categoryId: req.params.id } });
    if (productCount > 0) {
      throw new AppError(
        `Cannot delete category with ${productCount} associated product(s). Reassign products first.`,
        409
      );
    }

    await category.destroy();
    sendSuccess(res, null, 'Category deleted successfully');
  } catch (err) {
    next(err);
  }
};
