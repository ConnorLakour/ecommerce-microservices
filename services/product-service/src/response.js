const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
};

const ok = (body, statusCode = 200) => ({
  statusCode,
  headers: { "Content-Type": "application/json", ...CORS },
  body: JSON.stringify(body),
});

const created = (body) => ok(body, 201);

const error = (message, statusCode = 500) => ({
  statusCode,
  headers: { "Content-Type": "application/json", ...CORS },
  body: JSON.stringify({ error: message }),
});

const badRequest = (message) => error(message, 400);
const notFound = (message = "Not found") => error(message, 404);

module.exports = { ok, created, error, badRequest, notFound };