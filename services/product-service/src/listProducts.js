const { ScanCommand, QueryCommand } = require("@aws-sdk/lib-dynamodb");
const { db, TABLE } = require("./db");
const { ok, error } = require("./response");

/**
 * GET /products
 * GET /products?category=Kitchen
 *
 * Returns all products. Supports optional category filter via query string.
 * Uses a GSI (categoryIndex) when filtering to avoid a full table scan.
 */
exports.handler = async (event) => {
  console.log("listProducts event:", JSON.stringify(event));

  try {
    const category = event.queryStringParameters?.category;

    let items;

    if (category) {
      // Use the GSI to query by category — much cheaper than filtering a Scan
      const result = await db.send(new QueryCommand({
        TableName: TABLE,
        IndexName: "categoryIndex",
        KeyConditionExpression: "category = :cat",
        ExpressionAttributeValues: { ":cat": category },
      }));
      items = result.Items;
    } else {
      // Full table scan — fine for small catalogs
      const result = await db.send(new ScanCommand({ TableName: TABLE }));
      items = result.Items;
    }

    // Sort by name for consistent ordering
    items.sort((a, b) => a.name.localeCompare(b.name));

    return ok({ products: items, count: items.length });
  } catch (err) {
    console.error("listProducts error:", err);
    return error("Failed to fetch products");
  }
};