// Installs the structured logger as the global console before any other module
// runs, so a stray console.log in a dependency, a script or an un-updated module
// still produces a proper log line instead of unstructured noise.
//
// Required first thing in src/server.js, src/app.js and every CLI entry point.
const { logger, console: structuredConsole } = require('./logger');

global.console = structuredConsole;

module.exports = logger;
