const { Stack, Duration, RemovalPolicy, CfnOutput, Fn } = require("aws-cdk-lib");
const dynamodb   = require("aws-cdk-lib/aws-dynamodb");
const lambda     = require("aws-cdk-lib/aws-lambda");
const apigateway = require("aws-cdk-lib/aws-apigateway");
const sqs        = require("aws-cdk-lib/aws-sqs");
const { SqsEventSource } = require("aws-cdk-lib/aws-lambda-event-sources");
const path = require("path");

/**
 * PaymentServiceStack
 *
 * Provisions:
 *   - DynamoDB Payments table (with a GSI on orderId)
 *   - processPayment Lambda — triggered automatically by the SQS order queue
 *   - getPayment + getPaymentByOrder Lambdas behind API Gateway
 *
 * The SQS queue was created by OrderServiceStack and is imported here
 * by ARN using a CloudFormation export. This keeps the stacks decoupled
 * while still allowing the Payment Service to consume the queue.
 */
class PaymentServiceStack extends Stack {
  constructor(scope, id, props) {
    super(scope, id, props);

    // ── Import the SQS queue from OrderServiceStack ────────────────────────
    // OrderServiceStack exports the queue URL — we derive the ARN from it.
    const queueUrl = Fn.importValue("OrderQueueUrl");
    const queueArn = Fn.importValue("OrderQueueArn");

    const orderQueue = sqs.Queue.fromQueueAttributes(this, "ImportedOrderQueue", {
      queueUrl,
      queueArn,
    });

    // ── DynamoDB Payments table ────────────────────────────────────────────
    const table = new dynamodb.Table(this, "PaymentsTable", {
      tableName: "payments",
      partitionKey: { name: "paymentId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // GSI: look up a payment by orderId
    table.addGlobalSecondaryIndex({
      indexName: "orderIndex",
      partitionKey: { name: "orderId", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Import the Orders table so processPayment can update order status
    const ordersTable = dynamodb.Table.fromTableName(
      this, "ImportedOrdersTable", "orders"
    );

    // ── Shared Lambda config ───────────────────────────────────────────────
    const lambdaDefaults = {
      runtime: lambda.Runtime.NODEJS_20_X,
      timeout: Duration.seconds(30),
      memorySize: 256,
      code: lambda.Code.fromAsset(
        path.join(__dirname, "../services/payment-service")
      ),
      environment: {
        PAYMENTS_TABLE: table.tableName,
        ORDERS_TABLE:   "orders",
        NODE_OPTIONS:   "--enable-source-maps",
      },
    };

    // ── processPayment — SQS-triggered ────────────────────────────────────
    const processFn = new lambda.Function(this, "ProcessPayment", {
      ...lambdaDefaults,
      handler: "src/processPayment.handler",
      functionName: "payment-service-process",
      description: "SQS consumer — processes order-placed events",
    });

    // Wire the SQS queue directly to the Lambda
    // AWS will poll the queue and invoke this function automatically
    processFn.addEventSource(new SqsEventSource(orderQueue, {
      batchSize: 5,              // process up to 5 messages at once
      maxBatchingWindow: Duration.seconds(10),
      reportBatchItemFailures: true, // enables partial batch failure
    }));

    // ── HTTP Lambdas — API Gateway triggered ───────────────────────────────
    const getFn = new lambda.Function(this, "GetPayment", {
      ...lambdaDefaults,
      handler: "src/getPayment.handler",
      functionName: "payment-service-get",
      description: "GET /payments/{id} — fetch payment by ID",
    });

    const getByOrderFn = new lambda.Function(this, "GetPaymentByOrder", {
      ...lambdaDefaults,
      handler: "src/getPaymentByOrder.handler",
      functionName: "payment-service-get-by-order",
      description: "GET /payments?orderId= — fetch payment by order ID",
    });

    // ── IAM permissions ────────────────────────────────────────────────────
    table.grantWriteData(processFn);       // write payment records
    ordersTable.grantWriteData(processFn); // update order status
    orderQueue.grantConsumeMessages(processFn); // poll + delete SQS messages
    table.grantReadData(getFn);
    table.grantReadData(getByOrderFn);

    // ── API Gateway ────────────────────────────────────────────────────────
    const api = new apigateway.RestApi(this, "PaymentsApi", {
      restApiName: "payment-service",
      description: "Payment Service REST API",
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ["Content-Type", "Authorization"],
      },
      deployOptions: {
        stageName: "prod",
        tracingEnabled: true,
        loggingLevel: apigateway.MethodLoggingLevel.INFO,
      },
    });

    // /payments  — GET with ?orderId= query param
    const payments = api.root.addResource("payments");
    payments.addMethod("GET", new apigateway.LambdaIntegration(getByOrderFn));

    // /payments/{id}
    const payment = payments.addResource("{id}");
    payment.addMethod("GET", new apigateway.LambdaIntegration(getFn));

    // ── Stack outputs ──────────────────────────────────────────────────────
    new CfnOutput(this, "ApiUrl", {
      value: api.url,
      description: "Payment Service API Gateway URL",
      exportName: "PaymentServiceApiUrl",
    });

    new CfnOutput(this, "TableName", {
      value: table.tableName,
      description: "DynamoDB Payments table name",
      exportName: "PaymentsTableName",
    });
  }
}

module.exports = { PaymentServiceStack };