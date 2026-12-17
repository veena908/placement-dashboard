const { IdempotencyKey } = require('../models');
const { AppError } = require('../utils/AppError');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = async function idempotency(req, res, next) {
  const key = req.get('Idempotency-Key');
  if (req.method !== 'POST' || !key) return next();

  try {
    // The unique index lets only one request claim a key
    await IdempotencyKey.create({ key, path: req.originalUrl });
  } catch (err) {
    if (err.code !== 11000) return next(err);
    // Repeated key: return the first response (wait if it is still running)
    for (let i = 0; i < 100; i += 1) {
      const saved = await IdempotencyKey.findOne({ key }).lean();
      if (!saved) return idempotency(req, res, next); // first attempt failed, try again
      if (saved.status) return res.status(saved.status).json(saved.body);
      await wait(100);
    }
    return next(new AppError(409, 'DUPLICATE', 'A request with this Idempotency-Key is still running'));
  }

  // Save the response before sending it
  const send = res.json.bind(res);
  res.json = (body) => {
    const plain = JSON.parse(JSON.stringify(body));
    const done = res.statusCode >= 500
      ? IdempotencyKey.deleteOne({ key }) // server errors may be retried
      : IdempotencyKey.updateOne({ key }, { status: res.statusCode, body: plain });
    done.catch((err) => console.error('Idempotency save failed:', err.message)).finally(() => send(plain));
    return res;
  };
  next();
};
