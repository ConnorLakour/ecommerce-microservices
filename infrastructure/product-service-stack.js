const { Stack, Duration, RemovalPolicy } = require("aws-cdk-lib");
const dynamodb = require("aws-cdk-lib/aws-dynamodb");
const lambda = require("aws-cdk-lib/aws-lambda");
const apigateway = require("aws-cdk-lib/aws-apigateway");
const path = require("path");

/**
 * ProductServiceStack
 *
 * Provisions:
 *   - DynamoDB Products table (with a GSI on `category`)
 *   - 4 Lambda functions (list, get, create, delete)
 *   - API Gateway REST API wired to the Lambdas
 *
 * Deploy:
 *   cd infrastructure
 *   npx cdk deploy ProductServiceStack
 */
class ProductServiceStack extends Stack {
  constructor(scope, id, props) {
    super(scope, id, props);

    // ── DynamoDB Table ─────────────────────────────────────────────────────
    const table = new dynamodb.Table(this, "ProductsTable", {
      tableName: "products",
      partitionKey: { name: "productId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST, // no capacity planning needed
      removalPolicy: RemovalPolicy.RETAIN, // keep data if stack is deleted
    });

    // GSI: query products by category without scanning the whole table
    table.addGlobalSecondaryIndex({
      indexName: "categoryIndex",
      partitionKey: { name: "category", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // ── Shared Lambda config ───────────────────────────────────────────────
    const lambdaDefaults = {
      runtime: lambda.Runtime.NODEJS_20_X,
      timeout: Duration.seconds(10),
      memorySize: 256,
      code: lambda.Code.fromAsset(
        path.join(__dirname, "../services/product-service")
      ),
      environment: {
        PRODUCTS_TABLE: table.tableName,
        NODE_OPTIONS: "--enable-source-maps",
      },
    };

    // ── Lambda functions ───────────────────────────────────────────────────
    const listFn = new lambda.Function(this, "ListProducts", {
      ...lambdaDefaults,
      handler: "src/listProducts.handler",
      functionName: "product-service-list",
      description: "GET /products — list all products, optional ?category= filter",
    });

    const getFn = new lambda.Function(this, "GetProduct", {
      ...lambdaDefaults,
      handler: "src/getProduct.handler",
      functionName: "product-service-get",
      description: "GET /products/{id} — fetch single product",
    });

    const createFn = new lambda.Function(this, "CreateProduct", {
      ...lambdaDefaults,
      handler: "src/createProduct.handler",
      functionName: "product-service-create",
      description: "POST /products — create a new product",
    });

    const deleteFn = new lambda.Function(this, "DeleteProduct", {
      ...lambdaDefaults,
      handler: "src/deleteProduct.handler",
      functionName: "product-service-delete",
      description: "DELETE /products/{id} — remove a product",
    });

    // ── Grant DynamoDB permissions (least privilege) ───────────────────────
    table.grantReadData(listFn);
    table.grantReadData(getFn);
    table.grantWriteData(createFn);
    table.grantWriteData(deleteFn);
    // Note: grantReadData / grantWriteData are separate — createFn can't read,
    // deleteFn can't read. Principle of least privilege.

    // ── API Gateway ────────────────────────────────────────────────────────
    const api = new apigateway.RestApi(this, "ProductsApi", {
      restApiName: "product-service",
      description: "Product Service REST API",
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ["Content-Type", "Authorization"],
      },
      deployOptions: {
        stageName: "prod",
        // Enable access logging + tracing for observability
        tracingEnabled: true,
        loggingLevel: apigateway.MethodLoggingLevel.INFO,
      },
    });

    // /products
    const products = api.root.addResource("products");
    products.addMethod("GET",    new apigateway.LambdaIntegration(listFn));
    products.addMethod("POST",   new apigateway.LambdaIntegration(createFn));

    // /products/{id}
    const product = products.addResource("{id}");
    product.addMethod("GET",    new apigateway.LambdaIntegration(getFn));
    product.addMethod("DELETE", new apigateway.LambdaIntegration(deleteFn));

    // ── Stack outputs (shown after cdk deploy) ─────────────────────────────
    new (require("aws-cdk-lib").CfnOutput)(this, "ApiUrl", {
      value: api.url,
      description: "Product Service API Gateway URL",
      exportName: "ProductServiceApiUrl",
    });

    new (require("aws-cdk-lib").CfnOutput)(this, "TableName", {
      value: table.tableName,
      description: "DynamoDB Products table name",
      exportName: "ProductsTableName",
    });
  }
}

module.exports = { ProductServiceStack };