require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const multer = require('multer');

const { connectDB } = require('./config/db');
const { initSocket } = require('./socket');
const { UPLOAD_DIR } = require('./middleware/upload');
const {
  startDailyInventoryReportJob,
  startAutoArchiveJob
} = require('./jobs/dailyInventoryReport');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const categoryRoutes = require('./routes/category.routes');
const productRoutes = require('./routes/product.routes');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR));

// Health check endpoint (Lab 5 Exercise 1 - reveals worker PID & uptime in PM2 cluster)
app.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    pid: process.pid,
    uptime: process.uptime()
  });
});

app.get('/crash', (_req, res) => {
  res.send('Crashing this worker...');
  setTimeout(() => {
    process.exit(1); // or: throw new Error('boom');
  }, 0);
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/products', productRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint not found.' });
});

// Global error handler (including Multer upload errors)
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE' ? 'The file is too large (max 2 MB)!' : err.message;
    return res.status(400).json({ success: false, message });
  }
  console.error(err);
  return res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error.'
  });
});

const httpServer = http.createServer(app);
const io = initSocket(httpServer);
app.set('io', io);

connectDB()
  .then(() => {
    // Run scheduled jobs on a single instance (instance 0 in PM2 cluster mode)
    if (!process.env.NODE_APP_INSTANCE || process.env.NODE_APP_INSTANCE === '0') {
      startDailyInventoryReportJob();
      startAutoArchiveJob();
    }

    httpServer.listen(PORT, () => {
      console.log(`ShopAdmin API (HTTP + Socket.IO) running at http://localhost:${PORT} (PID ${process.pid})`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
