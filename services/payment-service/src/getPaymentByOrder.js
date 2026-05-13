const { QueryCommand } = require("@aws-sdk/lib-dynamodb");
const { db, PAYMENTS_TABLE } = require("./db");
const { ok, badRequest, notFound, error } = require("./response");

/**
 * GET /payments?orderId=abc123
 *
 * Looks up the payment for a given order using the orderIndex GSI.
 * Returns the payment record so the frontend can show payment status.
 */
exports.handler = async (event) => {
  console.log("getPaymentByOrder event:", JSON.stringify(event));

  try {
    const orderId = event.queryStringParameters?.orderId;
    if (!orderId) return badRequest("Missing orderId query parameter");

    const result = await db.send(new QueryCommand({
      TableName: PAYMENTS_TABLE,
      IndexName: "orderIndex",
      KeyConditionExpression: "orderId = :oid",
      ExpressionAttributeValues: { ":oid": orderId },
      Limit: 1,
    }));

    if (!result.Items || result.Items.length === 0) {
      return notFound(`No payment found for order ${orderId}`);
    }

    return ok(result.Items[0]);
  } catch (err) {
    console.error("getPaymentByOrder error:", err);
    return error("Failed to fetch payment");
  }
};