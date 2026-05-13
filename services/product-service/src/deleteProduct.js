const { DeleteCommand } = require("@aws-sdk/lib-dynamodb");
const { db, TABLE } = require("./db");
const { ok, notFound, badRequest, error } = require("./response");

/**
 * DELETE /products/{id}
 *
 * Deletes a product by ID. Uses a ConditionExpression to confirm the item
 * exists before deleting — returns 404 if it doesn't.
 */
exports.handler = async (event) => {
  console.log("deleteProduct event:", JSON.stringify(event));

  try {
    const productId = event.pathParameters?.id;
    if (!productId) return badRequest("Missing product ID");

    await db.send(new DeleteCommand({
      TableName: TABLE,
      Key: { productId },
      // Fail if the item doesn't exist — surfaces a proper 404 instead of silent no-op
      ConditionExpression: "attribute_not_exists(productId) = :false",
      ExpressionAttributeValues: { ":false": false },
    }));

    return ok({ message: `Product ${productId} deleted` });
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      return notFound(`Product not found`);
    }
    console.error("deleteProduct error:", err);
    return error("Failed to delete product");
  }
};