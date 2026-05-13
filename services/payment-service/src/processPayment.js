const { PutCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");
const { v4: uuidv4 } = require("uuid");
const { db, PAYMENTS_TABLE, ORDERS_TABLE } = require("./db");

/**
 * processPayment — SQS-triggered Lambda
 *
 * This handler is NOT called by API Gateway. It is invoked automatically
 * by AWS whenever a message lands in the "order-placed" SQS queue.
 *
 * SQS delivers messages in batches. We process each record individually
 * and use partial batch failure reporting — if one record fails, only
 * that message goes back to the queue, not the whole batch.
 *
 * Flow:
 *   1. Parse the order-placed event from SQS
 *   2. Simulate payment processing (sandbox mode)
 *   3. Write payment record to DynamoDB
 *   4. Update the order status to "confirmed" (or "payment-failed")
 */
exports.handler = async (event) => {
  console.log("processPayment SQS event:", JSON.stringify(event));

  const failedMessageIds = [];

  for (const record of event.Records) {
    try {
      await processRecord(record);
    } catch (err) {
      console.error("Failed to process record:", record.messageId, err);
      // Report this message as failed — SQS will retry it
      failedMessageIds.push({ itemIdentifier: record.messageId });
    }
  }

  // Partial batch failure response — only failed messages go back to queue
  return { batchItemFailures: failedMessageIds };
};

async function processRecord(record) {
  const body = JSON.parse(record.body);
  console.log("Processing order-placed event:", body);

  const { orderId, customerId, total, items, customer } = body;

  if (!orderId || !total) {
    throw new Error(`Invalid message — missing orderId or total: ${record.body}`);
  }

  // ── Simulate payment processing ──────────────────────────────────────────
  // In production this would call Stripe, Braintree, etc.
  // For sandbox: orders over $1000 are "declined", everything else succeeds.
  const paymentSucceeded = total < 1000;
  const paymentStatus    = paymentSucceeded ? "succeeded" : "declined";
  const failureReason    = paymentSucceeded ? null : "Amount exceeds sandbox limit";

  const now       = new Date().toISOString();
  const paymentId = uuidv4();

  // ── 1. Write payment record ───────────────────────────────────────────────
  const payment = {
    paymentId,
    orderId,
    customerId:    customerId || "guest",
    amount:        total,
    currency:      "USD",
    status:        paymentStatus,
    failureReason: failureReason,
    processedAt:   now,
    // Simulate a card charge — in prod this would be the Stripe charge ID etc.
    sandbox:       true,
    metadata: {
      itemCount:     items?.length || 0,
      customerEmail: customer?.email || null,
    },
  };

  await db.send(new PutCommand({
    TableName: PAYMENTS_TABLE,
    Item: payment,
  }));
  console.log(`Payment ${paymentId} recorded with status: ${paymentStatus}`);

  // ── 2. Update the order status ────────────────────────────────────────────
  const newOrderStatus = paymentSucceeded ? "confirmed" : "payment-failed";

  await db.send(new UpdateCommand({
    TableName: ORDERS_TABLE,
    Key: { orderId },
    UpdateExpression: "SET #status = :status, paymentId = :pid, updatedAt = :now",
    ExpressionAttributeNames: { "#status": "status" },
    ExpressionAttributeValues: {
      ":status": newOrderStatus,
      ":pid":    paymentId,
      ":now":    now,
    },
  }));
  console.log(`Order ${orderId} status updated to: ${newOrderStatus}`);
}