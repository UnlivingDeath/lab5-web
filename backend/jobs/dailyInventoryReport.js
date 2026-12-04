const cron = require('node-cron');
const Product = require('../models/Product');

function startDailyInventoryReportJob() {
  const schedule = process.env.CRON_INVENTORY_SCHEDULE || '* * * * *';

  cron.schedule(schedule, async () => {
    console.log('[CRON] Running inventory report at', new Date().toISOString());
    try {
      const report = await Product.aggregate([
        {
          $group: {
            _id: '$categoryId',
            totalProducts: { $sum: 1 },
            totalQuantity: { $sum: '$quantity' },
            stockValue: { $sum: { $multiply: ['$price', '$quantity'] } }
          }
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'categoryDoc'
          }
        },
        {
          $unwind: {
            path: '$categoryDoc',
            preserveNullAndEmptyArrays: true
          }
        },
        {
          $project: {
            _id: 0,
            category: { $ifNull: ['$categoryDoc.name', 'Unknown'] },
            totalProducts: 1,
            totalQuantity: 1,
            stockValue: 1
          }
        },
        {
          $sort: { stockValue: -1 }
        }
      ]);

      console.log('[CRON] Inventory by category:');
      console.table(report);
    } catch (error) {
      console.error('[CRON] Inventory report failed:', error.message);
    }
  });
}

function startAutoArchiveJob() {
  const schedule = process.env.CRON_ARCHIVE_SCHEDULE || '* * * * *';
  const windowMinutes = Number(process.env.AUTO_ARCHIVE_MINUTES) || 2;

  cron.schedule(schedule, async () => {
    console.log('[CRON] Running auto-archive at', new Date().toISOString());
    try {
      const cutoff = new Date(Date.now() - windowMinutes * 60 * 1000);
      const result = await Product.updateMany(
        {
          quantity: 0,
          status: { $ne: 'archived' },
          updatedAt: { $lte: cutoff }
        },
        {
          $set: { status: 'archived' }
        }
      );

      console.log(`[CRON] Auto-archive: ${result.modifiedCount} product(s) archived`);
    } catch (error) {
      console.error('[CRON] Auto-archive failed:', error.message);
    }
  });
}

module.exports = { startDailyInventoryReportJob, startAutoArchiveJob };
