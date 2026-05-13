const { PutCommand } = require("@aws-sdk/lib-dynamodb");
const { SendMessageCommand } = require("@aws-sdk/client-sqs");
const { v4: uuidv4 } = require("uuid");
const { db, sqs, TABLE, QUEUE_URL } = require("./db");
const { created, badRequest, error } = require("./response");

/**
 * POST /orders
 *
 * Body: {
 *   customerId: string,
 *   customer:   { name, email, address },
 *   items:      [{ productId, name, qty, price }],
 *   total:      number
 * }
 *
 * 1. Validates the request
 * 2. Writes the order to DynamoDB with status "pending"
 * 3. Publishes an "order-placed" event to SQS for the Payment Service
 */
exports.handler = async (event) => {
  console.log("createOrder event:", JSON.stringify(event));

  try {
    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return badRequest("Invalid JSON body");
    }

    // Validate required fields
    if (!body.customer?.name)  return badRequest("Missing customer.name");
    if (!body.customer?.email) return badRequest("Missing customer.email");
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return badRequest("items must be a non-empty array");
    }
    if (typeof body.total !== "number" || body.total <= 0) {
      return badRequest("total must be a positive number");
    }

    // Validate each line item
    for (const item of body.items) {
      if (!item.productId) return badRequest("Each item needs a productId");
      if (!item.qty || item.qty < 1) return badRequest("Each item needs qty >= 1");
      if (typeof item.price !== "number" || item.price <= 0) {
        return badRequest("Each item needs a positive price");
      }
    }

    const now = new Date().toISOString();
    const orderId = uuidv4();

    const order = {
      orderId,
      customerId:  body.customerId || "guest",
      customer:    body.customer,
      items:       body.items,
      total:       Number(body.total),
      status:      "pending",   // pending → confirmed → shipped → delivered
      createdAt:   now,
      updatedAt:   now,
    };

    // 1. Write order to DynamoDB
    await db.send(new PutCommand({
      TableName: TABLE,
      Item: order,
      ConditionExpression: "attribute_not_exists(orderId)",
    }));
    console.log("Order saved:", orderId);

    // 2. Publish event to SQS for the Payment Service to consume
    const sqsMessage = {
      eventType:  "order-placed",
      orderId:    order.orderId,
      customerId: order.customerId,
      total:      order.total,
      items:      order.items,
      customer:   order.customer,
      timestamp:  now,
    };

    await sqs.send(new SendMessageCommand({
      QueueUrl:     QUEUE_URL,
      MessageBody:  JSON.stringify(sqsMessage),
      // MessageGroupId not needed — standard queue, not FIFO
      MessageAttributes: {
        eventType: {
          DataType:    "String",
          StringValue: "order-placed",
        },
      },
    }));
    console.log("SQS event published for order:", orderId);

    return created(order);
  } catch (err) {
    console.error("createOrder error:", err);
    return error("Failed to create order");
  }
};