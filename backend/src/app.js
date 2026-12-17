const path = require('path');
const express = require('express');
const logger = require('./middleware/logger');
const idempotency = require('./middleware/idempotency');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(logger);
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));
app.use('/api/v1', idempotency, require('./routes'));
app.use(notFound);
app.use(errorHandler);

module.exports = app;
