const { QueryCommand, ScanCommand } = require("@aws-sdk/lib-dynamodb");
const { db, TABLE } = require("./db");
const { ok, error } = require("./response");

/**
 * GET /orders
 * GET /orders?customerId=abc123
 *
 * Without customerId: returns all orders (admin use, full table scan).
 * With customerId: queries the customerIndex GSI — fast and cheap.
 */
exports.handler = async (event) => {
  console.log("listOrders event:", JSON.stringify(event));

  try {
    const customerId = event.queryStringParameters?.customerId;

    let items;

    if (customerId) {
      const result = await db.send(new QueryCommand({
        TableName: TABLE,
        IndexName: "customerIndex",
        KeyConditionExpression: "customerId = :cid",
        ExpressionAttributeValues: { ":cid": customerId },
        // Most recent orders first
        ScanIndexForward: false,
      }));
      items = result.Items;
    } else {
      const result = await db.send(new ScanCommand({ TableName: TABLE }));
      items = result.Items;
      // Sort by createdAt descending
      items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return ok({ orders: items, count: items.length });
  } catch (err) {
    console.error("listOrders error:", err);
    return error("Failed to fetch orders");
  }
};