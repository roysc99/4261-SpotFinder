import express from 'express';
import apiRouter from './routes/index.js';
import { requestMetrics } from './modules/ops/metrics.js';

const app = express();

app.disable('x-powered-by');
// The Expo web client uses the same bearer session as the mobile app.
app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});
app.use(requestMetrics.middleware);
app.use('/api', apiRouter);
app.use((req, res) => {
  res.status(404).json({ error: { message: 'Route not found.' } });
});
app.use((error, req, res, next) => {
  const status = error.status || 500;
  const message = status === 500 ? 'Internal server error.' : error.message;
  res.status(status).json({ error: { message } });
});

export default app;
