import { Request, Response, NextFunction } from 'express';
import { Op, WhereOptions } from 'sequelize';
import { Product, Category } from '../models';
import { AuthRequest, ProductFilters } from '../types';
import { AppError, sendSuccess, sendCreated } from '../utils/response';
import { parsePagination, buildPaginatedResult } from '../utils/pagination';

// ─── GET /products ───────────────────────────────────────────────────────────
export const getAllProducts = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = req.query as ProductFilters;
    const options = parsePagination(query, 'createdAt');

    // Build where clause dynamically
    const where: WhereOptions<any> = { isActive: true };

    if (query.category) {
      where.categoryId = query.category;
    }

    if (query.minPrice || query.maxPrice) {
      where.price = {
        ...(query.minPrice && { [Op.gte]: parseFloat(query.minPrice) }),
        ...(query.maxPrice && { [Op.lte]: parseFloat(query.maxPrice) }),
      };
    }

    if (query.inStock === 'true') {
      where.stock = { [Op.gt]: 0 };
    }

    if (query.search) {
      (where as any)[Op.or] = [
        { title: { [Op.iLike]: `%${query.search}%` } },
        { description: { [Op.iLike]: `%${query.search}%` } },
      ];
    }

    const { count, rows } = await Product.findAndCountAll({
      where,
      include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
      order: [[options.sortBy, options.sortOrder]],
      limit: options.limit,
      offset: options.offset,
      distinct: true,
    });

    sendSuccess(res, buildPaginatedResult(rows, count, options), 'Products retrieved');
  } catch (err) {
    next(err);
  }
};

// ─── GET /products/:id ───────────────────────────────────────────────────────
export const getProductById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const product = await Product.findOne({
      where: { id: req.params.id, isActive: true },
      include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
    });
    if (!product) throw new AppError('Product not found', 404);
    sendSuccess(res, product, 'Product retrieved');
  } catch (err) {
    next(err);
  }
};

// ─── GET /products/slug/:slug ────────────────────────────────────────────────
export const getProductBySlug = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const product = await Product.findOne({
      where: { slug: req.params.slug, isActive: true },
      include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
    });
    if (!product) throw new AppError('Product not found', 404);
    sendSuccess(res, product, 'Product retrieved');
  } catch (err) {
    next(err);
  }
};

// ─── POST /admin/products ────────────────────────────────────────────────────
export const createProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      title, description, price, comparePrice,
      categoryId, stock, images, sku, isFeatured, isActive,
    } = req.body;

    const category = await Category.findByPk(categoryId);
    if (!category) throw new AppError('Category not found', 404);

    const product = await Product.create({
      title, description, price, comparePrice,
      categoryId, stock, images, sku, isFeatured, isActive,
    });

    const created = await Product.findByPk(product.id, {
      include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
    });

    sendCreated(res, created, 'Product created successfully');
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /admin/products/:id ───────────────────────────────────────────────
export const updateProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) throw new AppError('Product not found', 404);

    const {
      title, description, price, comparePrice,
      categoryId, stock, images, sku, isFeatured, isActive,
    } = req.body;

    if (categoryId) {
      const category = await Category.findByPk(categoryId);
      if (!category) throw new AppError('Category not found', 404);
    }

    await product.update({
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(price !== undefined && { price }),
      ...(comparePrice !== undefined && { comparePrice }),
      ...(categoryId !== undefined && { categoryId }),
      ...(stock !== undefined && { stock }),
      ...(images !== undefined && { images }),
      ...(sku !== undefined && { sku }),
      ...(isFeatured !== undefined && { isFeatured }),
      ...(isActive !== undefined && { isActive }),
    });

    const updated = await Product.findByPk(product.id, {
      include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
    });

    sendSuccess(res, updated, 'Product updated successfully');
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /admin/products/:id ──────────────────────────────────────────────
export const deleteProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) throw new AppError('Product not found', 404);

    // Soft delete
    await product.update({ isActive: false });
    sendSuccess(res, null, 'Product deleted successfully');
  } catch (err) {
    next(err);
  }
};

// ─── GET /products/featured ──────────────────────────────────────────────────
export const getFeaturedProducts = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const options = parsePagination(req.query as any, 'createdAt');
    const { count, rows } = await Product.findAndCountAll({
      where: { isActive: true, isFeatured: true },
      include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'slug'] }],
      order: [[options.sortBy, options.sortOrder]],
      limit: options.limit,
      offset: options.offset,
      distinct: true,
    });
    sendSuccess(res, buildPaginatedResult(rows, count, options), 'Featured products retrieved');
  } catch (err) {
    next(err);
  }
};
