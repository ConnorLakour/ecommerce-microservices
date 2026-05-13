const { GetCommand } = require("@aws-sdk/lib-dynamodb");
const { db, TABLE } = require("./db");
const { ok, notFound, badRequest, error } = require("./response");

/**
 * GET /products/{id}
 *
 * Fetches a single product by its partition key (productId).
 * Returns 404 if the product doesn't exist.
 */
exports.handler = async (event) => {
  console.log("getProduct event:", JSON.stringify(event));

  try {
    const productId = event.pathParameters?.id;
    if (!productId) return badRequest("Missing product ID");

    const result = await db.send(new GetCommand({
      TableName: TABLE,
      Key: { productId },
    }));

    if (!result.Item) {
      return notFound(`Product ${productId} not found`);
    }

    return ok(result.Item);
  } catch (err) {
    console.error("getProduct error:", err);
    return error("Failed to fetch product");
  }
};