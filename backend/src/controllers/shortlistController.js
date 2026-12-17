const { allocate, results } = require('../services/placement');

exports.allocate = async (req, res) => res.status(201).json({ success: true, data: await allocate() });

exports.list = async (req, res) => res.json({ success: true, data: await results() });
