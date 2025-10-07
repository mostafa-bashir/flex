const express = require('express');
const cors = require('cors');
const reviewsRouter = require('./routes/reviews');

const app = express();
const PORT = process.env.PORT || 8001;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/reviews', reviewsRouter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'Reviews Dashboard API'
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Reviews Dashboard API',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      hostaway: '/api/reviews/hostaway',
      google: '/api/reviews/google',
      approve: '/api/reviews/approve'
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    error: 'Something went wrong!',
    message: err.message
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
    message: `Cannot ${req.method} ${req.originalUrl}`
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Reviews API available at http://localhost:${PORT}/api/reviews/hostaway`);
});
