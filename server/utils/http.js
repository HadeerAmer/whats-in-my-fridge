// A tiny error class so routes can `throw httpError(404, 'Recipe not found')`.
// The central error handler in index.js turns it into { error, fields }.
class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

const httpError = (status, message, fields) => new HttpError(status, message, fields);

// Throws a 400 with field errors when the validator found any.
function assertValid(errors) {
  if (Object.keys(errors).length > 0) {
    throw httpError(400, 'Please fix the highlighted fields.', errors);
  }
}

// Parses a positive integer route param or throws 404/400.
function parseId(value, what = 'Resource') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw httpError(404, `${what} not found.`);
  return id;
}

module.exports = { HttpError, httpError, assertValid, parseId };
