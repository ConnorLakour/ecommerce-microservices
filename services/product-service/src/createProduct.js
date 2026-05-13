const { PutCommand } = require("@aws-sdk/lib-dynamodb");
const { v4: uuidv4 } = require("uuid");
const { db, TABLE } = require("./db");
const { created, badRequest, error } = require("./response");

const REQUIRED_FIELDS = ["name", "price", "category", "description"];
const VALID_CATEGORIES = ["Kitchen", "Apparel", "Accessories", "Home", "Electronics", "Other"];

/**
 * POST /products
 *
 * Body: { name, price, category, description, stock? }
 *
 * Validates input, generates a UUID, and writes to DynamoDB.
 * Returns the created product with its new ID.
 */
exports.handler = async (event) => {
  console.log("createProduct event:", JSON.stringify(event));

  try {
    // Parse body
    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return badRequest("Invalid JSON body");
    }

    // Validate required fields
    for (const field of REQUIRED_FIELDS) {
      if (!body[field] && body[field] !== 0) {
        return badRequest(`Missing required field: ${field}`);
      }
    }

    // Validate types
    if (typeof body.price !== "number" || body.price <= 0) {
      return badRequest("price must be a positive number");
    }
    if (!VALID_CATEGORIES.includes(body.category)) {
      return badRequest(`category must be one of: ${VALID_CATEGORIES.join(", ")}`);
    }

    const now = new Date().toISOString();

    const product = {
      productId: uuidv4(),
      name: String(body.name).trim(),
      price: Number(body.price),
      category: body.category,
      description: String(body.description).trim(),
      stock: typeof body.stock === "number" ? body.stock : 0,
      createdAt: now,
      updatedAt: now,
    };

    await db.send(new PutCommand({
      TableName: TABLE,
      Item: product,
      // Prevent overwriting an existing item (safety net for UUID collisions)
      ConditionExpression: "attribute_not_exists(productId)",
    }));

    console.log("Created product:", product.productId);
    return created(product);
  } catch (err) {
    console.error("createProduct error:", err);
    return error("Failed to create product");
  }
};