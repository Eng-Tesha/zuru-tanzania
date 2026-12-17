// Vercel serverless entry point. Every request is rewritten here and handled by
// the same Express app that runs under Node in Docker/production.
require('../src/config/logging-bootstrap');
module.exports = require('../src/app');
