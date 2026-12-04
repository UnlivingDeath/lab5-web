const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');
const { PRODUCTS_ROOM } = require('../socket');

async function assertCategoryExists(categoryId) {
  if (!categoryId || !mongoose.Types.ObjectId.isValid(categoryId)) {
    const err = new Error('A valid categoryId is required.');
    err.status = 400;
    throw err;
  }
  const exists = await Category.exists({ _id: categoryId });
  if (!exists) {
    const err = new Error('Selected category does not exist.');
    err.status = 400;
    throw err;
  }
}

exports.getProducts = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.categoryId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.categoryId)) {
        return res.status(200).json({ success: true, count: 0, data: [] });
      }
      filter.categoryId = req.query.categoryId;
    }

    const products = await Product.find(filter)
      .populate('categoryId', 'name')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: products.length,
      data: products
    });
  } catch (error) {
    return next(error);
  }
};

exports.createProduct = async (req, res, next) => {
  try {
    const { categoryId, name, quantity, price } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Product name is required.' });
    }

    await assertCategoryExists(categoryId);

    const parsedQuantity = quantity !== undefined ? Number(quantity) : 0;
    const parsedPrice = Number(price);

    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 0) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be a non-negative integer.'
      });
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({
        success: false,
        message: 'Price must be a non-negative number.'
      });
    }

    const created = await Product.create({
      categoryId,
      name: String(name).trim(),
      quantity: parsedQuantity,
      price: parsedPrice
    });

    const product = await Product.findById(created._id).populate('categoryId', 'name');

    return res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      data: product
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    return next(error);
  }
};

exports.updateProduct = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const updates = {};
    const { categoryId, name, quantity, price, status } = req.body || {};

    if (categoryId !== undefined) {
      await assertCategoryExists(categoryId);
      updates.categoryId = categoryId;
    }
    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ success: false, message: 'Product name cannot be empty.' });
      }
      updates.name = String(name).trim();
    }
    if (quantity !== undefined) {
      const parsedQuantity = Number(quantity);
      if (!Number.isInteger(parsedQuantity) || parsedQuantity < 0) {
        return res.status(400).json({
          success: false,
          message: 'Quantity must be a non-negative integer.'
        });
      }
      updates.quantity = parsedQuantity;
    }
    if (price !== undefined) {
      const parsedPrice = Number(price);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({
          success: false,
          message: 'Price must be a non-negative number.'
        });
      }
      updates.price = parsedPrice;
    }
    if (status !== undefined) {
      if (!['active', 'archived'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status value.' });
      }
      updates.status = status;
    }

    const product = await Product.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    }).populate('categoryId', 'name');

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Broadcast live product update to users viewing the Products page (Lab 5 Exercise 2)
    const io = req.app.get('io');
    if (io) {
      io.to(PRODUCTS_ROOM).emit('productUpdated', {
        product,
        updatedBy: req.user.id
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      data: product
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    return next(error);
  }
};

exports.deleteProduct = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Product deleted successfully.'
    });
  } catch (error) {
    return next(error);
  }
};
