import app from './app.js';
import { config } from './config/env.js';
import './config/firebase.js';

app.listen(config.port, () => {
  console.log(`SpotFinder API listening on port ${config.port}`);
});
