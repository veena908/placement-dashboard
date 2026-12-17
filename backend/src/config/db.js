const dns = require('dns');
const mongoose = require('mongoose');
const models = require('../models');

async function connectDB(uri) {
  if (!uri) throw new Error('MONGODB_URI is missing. Copy .env.example to .env');
  // Fix for "querySrv ECONNREFUSED": some PCs give Node a DNS server that cannot look up Atlas
  if (process.env.DNS_SERVERS) dns.setServers(process.env.DNS_SERVERS.split(','));
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  // Creates collections and indexes before any request (transactions need them to exist)
  await Promise.all(Object.values(models).map((model) => model.init()));
}

module.exports = connectDB;
