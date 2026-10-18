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
  const status = error.status || 500;
  const message = status === 500 ? 'Internal server error.' : error.message;
  res.status(status).json({ error: { message } });
});

export default app;
