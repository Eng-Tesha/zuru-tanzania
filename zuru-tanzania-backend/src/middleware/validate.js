const AppError = require('../utils/AppError');

// validate({ body, query, params }) with zod schemas. Parsed values replace the originals.
const validate = (schemas) => (req, _res, next) => {
  for (const key of ['body', 'query', 'params']) {
    if (!schemas[key]) continue;
    const result = schemas[key].safeParse(req[key]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      throw AppError.badRequest('Validation failed', details);
    }
    // Express 5: req.query is a getter, so define an own property instead of assigning
    Object.defineProperty(req, key, { value: result.data, writable: true, configurable: true, enumerable: true });
  }
  next();
};

module.exports = validate;
