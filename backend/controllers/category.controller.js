const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');

exports.getCategories = async (_req, res, next) => {
  try {
    const categories = await Category.find().sort({ name: 1 });
    return res.status(200).json({
      success: true,
      count: categories.length,
      data: categories
    });
  } catch (error) {
    return next(error);
  }
};

exports.createCategory = async (req, res, next) => {
  try {
    const { name } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }

    const trimmedName = String(name).trim();
    const existing = await Category.findOne({ name: trimmedName });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Category already exists.' });
    }

    const category = await Category.create({ name: trimmedName });
    return res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      data: category
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'Category already exists.' });
    }
    return next(error);
  }
};

exports.updateCategory = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    const { name } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }

    const trimmedName = String(name).trim();
    const duplicate = await Category.findOne({
      name: trimmedName,
      _id: { $ne: req.params.id }
    });
    if (duplicate) {
      return res.status(409).json({ success: false, message: 'Category name already exists.' });
    }

    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { name: trimmedName },
      { new: true, runValidators: true }
    );
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Category updated successfully.',
      data: category
    });
  } catch (error) {
    return next(error);
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    const inUse = await Product.exists({ categoryId: req.params.id });
    if (inUse) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete a category that still has products.'
      });
    }

    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Category deleted successfully.'
    });
  } catch (error) {
    return next(error);
  }
};
