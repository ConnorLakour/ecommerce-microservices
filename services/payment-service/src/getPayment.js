const { GetCommand } = require("@aws-sdk/lib-dynamodb");
const { db, PAYMENTS_TABLE } = require("./db");
const { ok, notFound, badRequest, error } = require("./response");

/**
 * GET /payments/{id}
 *
 * Fetches a payment record by paymentId.
 * Useful for checking payment status from the frontend.
 */
exports.handler = async (event) => {
  console.log("getPayment event:", JSON.stringify(event));

  try {
    const paymentId = event.pathParameters?.id;
    if (!paymentId) return badRequest("Missing payment ID");

    const result = await db.send(new GetCommand({
      TableName: PAYMENTS_TABLE,
      Key: { paymentId },
    }));

    if (!result.Item) return notFound(`Payment ${paymentId} not found`);

    return ok(result.Item);
  } catch (err) {
    console.error("getPayment error:", err);
    return error("Failed to fetch payment");
  }
};