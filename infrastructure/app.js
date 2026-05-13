const cdk = require("aws-cdk-lib");
const { ProductServiceStack } = require("./product-service-stack");
const { OrderServiceStack }   = require("./order-service-stack");
const { PaymentServiceStack } = require("./payment-service-stack");
const { ContactServiceStack } = require("./contact-service-stack");


const app = new cdk.App();

const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region:  process.env.CDK_DEFAULT_REGION || "us-east-1",
};

new ProductServiceStack(app, "ProductServiceStack", {
  env,
  description: "E-commerce Product Service — DynamoDB + Lambda + API Gateway",
});

new OrderServiceStack(app, "OrderServiceStack", {
  env,
  description: "E-commerce Order Service — DynamoDB + SQS + Lambda + API Gateway",
});

new PaymentServiceStack(app, "PaymentServiceStack", {
  env,
  description: "E-commerce Payment Service — DynamoDB + SQS consumer + Lambda + API Gateway",
});

new ContactServiceStack(app, "ContactServiceStack", {
  env,
  description: "E-commerce Contact Service — DynamoDB + Lambda + API Gateway",
});
