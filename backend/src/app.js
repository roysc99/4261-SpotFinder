import express from 'express';
import apiRouter from './routes/index.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.use('/api', apiRouter);
app.use((req, res) => {
  res.status(404).json({ error: { message: 'Route not found.' } });
});
app.use((error, req, res, next) => {
  const isExpectedError = [400, 502, 503, 504].includes(error.status);
  const status = isExpectedError ? error.status
    : error.type === 'entity.parse.failed' ? 400
    : error.type === 'entity.too.large' ? 413 : 500;
  const message = isExpectedError ? error.message
    : status === 400 ? 'Invalid JSON body.'
    : status === 413 ? 'Request body is too large.' : 'Internal server error.';
  res.status(status).json({ error: { message } });
});

export default app;
