const { GetCommand } = require("@aws-sdk/lib-dynamodb");
const { db, TABLE } = require("./db");
const { ok, notFound, badRequest, error } = require("./response");

/**
 * GET /orders/{id}
 *
 * Fetches a single order by orderId.
 * Returns 404 if the order doesn't exist.
 */
exports.handler = async (event) => {
  console.log("getOrder event:", JSON.stringify(event));

  try {
    const orderId = event.pathParameters?.id;
    if (!orderId) return badRequest("Missing order ID");

    const result = await db.send(new GetCommand({
      TableName: TABLE,
      Key: { orderId },
    }));

    if (!result.Item) {
      return notFound(`Order ${orderId} not found`);
    }

    return ok(result.Item);
  } catch (err) {
    console.error("getOrder error:", err);
    return error("Failed to fetch order");
  }
};