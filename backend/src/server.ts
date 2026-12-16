import { app } from './app.js';
import { env } from './config/env.js';

app.listen(env.BACKEND_PORT, (error) => {
  if (error) throw error;
  console.log(`API listening on ${env.BACKEND_PORT}`);
});
