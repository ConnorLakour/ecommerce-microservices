const { Stack, Duration, RemovalPolicy, CfnOutput } = require("aws-cdk-lib");
const dynamodb  = require("aws-cdk-lib/aws-dynamodb");
const lambda    = require("aws-cdk-lib/aws-lambda");
const apigateway = require("aws-cdk-lib/aws-apigateway");
const sqs       = require("aws-cdk-lib/aws-sqs");
const path      = require("path");

/**
 * OrderServiceStack
 *
 * Provisions:
 *   - SQS queue (order-placed events → Payment Service)
 *   - DynamoDB Orders table (with a GSI on customerId)
 *   - 4 Lambda functions (create, get, list, updateStatus)
 *   - API Gateway REST API
 */
class OrderServiceStack extends Stack {
  constructor(scope, id, props) {
    super(scope, id, props);

    // ── SQS Queue ──────────────────────────────────────────────────────────
    // Dead-letter queue: messages that fail 3 times go here for inspection
    const dlq = new sqs.Queue(this, "OrdersDLQ", {
      queueName: "orders-dlq",
      retentionPeriod: Duration.days(14),
    });

    const orderQueue = new sqs.Queue(this, "OrderQueue", {
      queueName: "order-placed",
      visibilityTimeout: Duration.seconds(30),
      deadLetterQueue: {
        queue: dlq,
        maxReceiveCount: 3, // retry 3 times before sending to DLQ
      },
    });

    // ── DynamoDB Table ─────────────────────────────────────────────────────
    const table = new dynamodb.Table(this, "OrdersTable", {
      tableName: "orders",
      partitionKey: { name: "orderId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // GSI: query orders by customerId without scanning the whole table
    table.addGlobalSecondaryIndex({
      indexName: "customerIndex",
      partitionKey: { name: "customerId", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "createdAt", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // ── Shared Lambda config ───────────────────────────────────────────────
    const lambdaDefaults = {
      runtime: lambda.Runtime.NODEJS_20_X,
      timeout: Duration.seconds(10),
      memorySize: 256,
      code: lambda.Code.fromAsset(
        path.join(__dirname, "../services/order-service")
      ),
      environment: {
        ORDERS_TABLE:    table.tableName,
        ORDER_QUEUE_URL: orderQueue.queueUrl,
        NODE_OPTIONS:    "--enable-source-maps",
      },
    };

    // ── Lambda functions ───────────────────────────────────────────────────
    const createFn = new lambda.Function(this, "CreateOrder", {
      ...lambdaDefaults,
      handler: "src/createOrder.handler",
      functionName: "order-service-create",
      description: "POST /orders — create order and publish to SQS",
    });

    const getFn = new lambda.Function(this, "GetOrder", {
      ...lambdaDefaults,
      handler: "src/getOrder.handler",
      functionName: "order-service-get",
      description: "GET /orders/{id} — fetch single order",
    });

    const listFn = new lambda.Function(this, "ListOrders", {
      ...lambdaDefaults,
      handler: "src/listOrders.handler",
      functionName: "order-service-list",
      description: "GET /orders — list orders, optional ?customerId= filter",
    });

    const updateFn = new lambda.Function(this, "UpdateOrderStatus", {
      ...lambdaDefaults,
      handler: "src/updateOrderStatus.handler",
      functionName: "order-service-update-status",
      description: "PATCH /orders/{id}/status — update order status",
    });

    // ── IAM permissions (least privilege) ─────────────────────────────────
    table.grantWriteData(createFn);
    table.grantReadData(getFn);
    table.grantReadData(listFn);
    table.grantReadWriteData(updateFn); // needs read (fetch current) + write (update)
    orderQueue.grantSendMessages(createFn); // only createFn talks to SQS

    // ── API Gateway ────────────────────────────────────────────────────────
    const api = new apigateway.RestApi(this, "OrdersApi", {
      restApiName: "order-service",
      description: "Order Service REST API",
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

    // /orders
    const orders = api.root.addResource("orders");
    orders.addMethod("GET",  new apigateway.LambdaIntegration(listFn));
    orders.addMethod("POST", new apigateway.LambdaIntegration(createFn));

    // /orders/{id}
    const order = orders.addResource("{id}");
    order.addMethod("GET", new apigateway.LambdaIntegration(getFn));

    // /orders/{id}/status
    const status = order.addResource("status");
    status.addMethod("PATCH", new apigateway.LambdaIntegration(updateFn));

    // ── Stack outputs ──────────────────────────────────────────────────────
    new CfnOutput(this, "ApiUrl", {
      value: api.url,
      description: "Order Service API Gateway URL",
      exportName: "OrderServiceApiUrl",
    });

    new CfnOutput(this, "QueueUrl", {
      value: orderQueue.queueUrl,
      description: "SQS order-placed queue URL",
      exportName: "OrderQueueUrl",
    });

    new CfnOutput(this, "QueueArn", {
      value: orderQueue.queueArn,
      description: "SQS order-placed queue ARN",
      exportName: "OrderQueueArn",
    });

    new CfnOutput(this, "TableName", {
      value: table.tableName,
      description: "DynamoDB Orders table name",
      exportName: "OrdersTableName",
    });
  }
}

module.exports = { OrderServiceStack };
