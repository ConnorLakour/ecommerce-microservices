# E-Commerce Microservices — AWS Portfolio Project

A production-style microservices application built on AWS Lambda, API Gateway, DynamoDB, and SQS. Deployed with AWS CDK as Infrastructure as Code.

🌐 **Live site:** [connorlakour.com/shop](https://connorlakour.com/shop)

---

## Architecture

```
React Storefront (S3 + CloudFront)
        │
        ▼
   API Gateway
  ┌─────┼──────┐
  ▼     ▼      ▼
Product Order Payment
Service Service Service
          │      ▲
          ▼      │
        SQS ─────┘
```

### Services

| Service | Endpoints | Description |
|---|---|---|
| Product | GET /products, GET /products/{id}, POST /products, DELETE /products/{id} | Product catalog backed by DynamoDB |
| Order | GET /orders, GET /orders/{id}, POST /orders, PATCH /orders/{id}/status | Order management, publishes to SQS on creation |
| Payment | GET /payments, GET /payments/{id} | SQS-triggered payment processor |
| Contact | POST /contact | Sends contact form emails via SES |

---

## Tech stack

- **Runtime:** Node.js 20 on AWS Lambda
- **API:** AWS API Gateway (REST)
- **Database:** AWS DynamoDB (one table per service)
- **Messaging:** AWS SQS (order to payment event flow)
- **Email:** AWS SES
- **Infrastructure:** AWS CDK
- **Frontend:** React deployed to S3 + CloudFront

---

## Quick start

### Prerequisites

- Node.js 18+
- AWS CLI configured (aws configure)
- AWS CDK installed (npm install -g aws-cdk)

### Clone and install

```bash
git clone https://github.com/ConnorLakour/ecommerce-microservices.git
cd ecommerce-microservices
```

Install dependencies for each service:

```bash
cd services/product-service && npm install && cd ../..
cd services/order-service && npm install && cd ../..
cd services/payment-service && npm install && cd ../..
cd services/contact-service && npm install && cd ../..
cd infrastructure && npm install && cd ..
```

---

## Deployment

### First time only

```bash
cd infrastructure
npx cdk bootstrap
```

### Deploy all stacks

```bash
cd infrastructure
npx cdk deploy ProductServiceStack
npx cdk deploy OrderServiceStack
npx cdk deploy PaymentServiceStack
npx cdk deploy ContactServiceStack
```

### Seed sample product data

```powershell
cd services/product-service
$env:PRODUCTS_TABLE="products"
node seed.js
```

### Deploy the frontend

```bash
cd storefront
npm install
npm run build
aws s3 sync build s3://YOUR_BUCKET/shop --delete
aws cloudfront create-invalidation --distribution-id YOUR_DIST_ID --paths "/*"
```

---

## Key design decisions

**Each service owns its own DynamoDB table.** No shared databases between services — core microservices principle.

**SQS decouples Order and Payment services.** When an order is placed the Order Service publishes to SQS. Payment consumes it asynchronously. If Payment goes down, messages wait in the queue.

**Dead-letter queue on SQS.** Messages that fail 3 times move to a DLQ instead of being silently dropped.

**Least-privilege IAM.** Each Lambda only has the exact permissions it needs.

**Infrastructure as Code with CDK.** Entire AWS infrastructure defined in JavaScript, deployable to any AWS account with one command.

---

## License

MIT
