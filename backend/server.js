require('dotenv').config({ quiet: true });
const app = require('./src/app');
const connectDB = require('./src/config/db');

const PORT = process.env.PORT || 3000;

connectDB(process.env.MONGODB_URI)
  .then(() => app.listen(PORT, (err) => {
    if (err) throw err; // e.g. the port is already in use
    console.log(`Server running at http://localhost:${PORT}`);
  }))
  .catch((err) => {
    console.error('Could not start the server:', err.message);
    process.exit(1);
  });
