const { UpdateCommand } = require("@aws-sdk/lib-dynamodb");
const { db, TABLE } = require("./db");
const { ok, badRequest, notFound, error } = require("./response");

const VALID_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];

// Allowed status transitions — prevents going backwards
const TRANSITIONS = {
  pending:   ["confirmed", "cancelled"],
  confirmed: ["shipped",   "cancelled"],
  shipped:   ["delivered"],
  delivered: [],
  cancelled: [],
};

/**
 * PATCH /orders/{id}/status
 *
 * Body: { status: "confirmed" | "shipped" | "delivered" | "cancelled" }
 *
 * Validates the transition is legal before updating.
 * For example: you can't go from "shipped" back to "pending".
 */
exports.handler = async (event) => {
  console.log("updateOrderStatus event:", JSON.stringify(event));

  try {
    const orderId = event.pathParameters?.id;
    if (!orderId) return badRequest("Missing order ID");

    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return badRequest("Invalid JSON body");
    }

    const newStatus = body.status;
    if (!newStatus) return badRequest("Missing status in body");
    if (!VALID_STATUSES.includes(newStatus)) {
      return badRequest(`Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`);
    }

    // Fetch current order to validate the transition
    const { GetCommand } = require("@aws-sdk/lib-dynamodb");
    const current = await db.send(new GetCommand({
      TableName: TABLE,
      Key: { orderId },
    }));

    if (!current.Item) return notFound(`Order ${orderId} not found`);

    const currentStatus = current.Item.status;
    const allowed = TRANSITIONS[currentStatus] || [];

    if (!allowed.includes(newStatus)) {
      return badRequest(
        `Cannot transition from "${currentStatus}" to "${newStatus}". ` +
        `Allowed: ${allowed.length ? allowed.join(", ") : "none (terminal state)"}`
      );
    }

    const now = new Date().toISOString();

    const result = await db.send(new UpdateCommand({
      TableName: TABLE,
      Key: { orderId },
      UpdateExpression: "SET #status = :status, updatedAt = :now",
      ExpressionAttributeNames: { "#status": "status" }, // 'status' is a reserved word in DynamoDB
      ExpressionAttributeValues: { ":status": newStatus, ":now": now },
      ReturnValues: "ALL_NEW",
    }));

    console.log(`Order ${orderId} status: ${currentStatus} → ${newStatus}`);
    return ok(result.Attributes);
  } catch (err) {
    console.error("updateOrderStatus error:", err);
    return error("Failed to update order status");
  }
};