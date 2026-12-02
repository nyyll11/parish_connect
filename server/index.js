import { createApp } from './app.js';
import { ensureDatabaseReady } from './db.js';

const PORT = Number(process.env.PORT || 4000);
const app = createApp({ serveStatic: process.env.NODE_ENV === 'production' });

async function start() {
  try {
    await ensureDatabaseReady();
    console.log('MariaDB connected and schema verified.');
  } catch (err) {
    console.error(
      'MariaDB connection failed. Make sure XAMPP MySQL/MariaDB is running:',
      err.message
    );
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Parish Connect API running at http://localhost:${PORT}`);
  });
}

start();
