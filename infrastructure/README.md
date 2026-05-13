# E-Commerce Microservices — AWS Portfolio Project

A production-style microservices app built on AWS Lambda, API Gateway, DynamoDB, and SQS — deployed with AWS CDK.

## Architecture

```
Client (React)
     │
     ▼
API Gateway
  ├── /products  → Product Service (Lambda + DynamoDB)
  ├── /orders    → Order Service   (Lambda + DynamoDB + SQS publisher)
  └── /payments  → Payment Service (Lambda + DynamoDB + SQS consumer)
```

## Project structure

```
ecommerce/
├── services/
│   ├── product-service/       ← Lambda handlers + package.json
│   │   ├── src/
│   │   │   ├── db.js              shared DynamoDB client
│   │   │   ├── response.js        HTTP response helpers
│   │   │   ├── listProducts.js    GET /products
│   │   │   ├── getProduct.js      GET /products/{id}
│   │   │   ├── createProduct.js   POST /products
│   │   │   └── deleteProduct.js   DELETE /products/{id}
│   │   └── seed.js            populate table with sample data
│   ├── order-service/         ← (coming next)
│   └── payment-service/       ← (coming next)
│
├── infrastructure/
│   ├── app.js                 CDK app entrypoint
│   ├── product-service-stack.js
│   └── cdk.json
│
└── frontend/                  ← React storefront (coming next)
```

## Prerequisites

```bash
npm install -g aws-cdk
aws configure   # set your Access Key ID, Secret, and default region
```

## Deploy Product Service

```bash
# 1. Install Lambda dependencies
cd services/product-service
npm install

# 2. Install CDK dependencies
cd ../../infrastructure
npm install

# 3. Bootstrap CDK (one-time per AWS account/region)
npx cdk bootstrap

# 4. Deploy
npx cdk deploy ProductServiceStack
```

CDK will print the API Gateway URL when done:
```
Outputs:
ProductServiceStack.ApiUrl = https://xxxxxxxxxx.execute-api.us-east-1.amazonaws.com/prod/
```

## Seed sample data

```bash
cd services/product-service
PRODUCTS_TABLE=products node seed.js
```

## Test the API

```bash
BASE=https://xxxxxxxxxx.execute-api.us-east-1.amazonaws.com/prod

# List all products
curl $BASE/products

# Filter by category
curl "$BASE/products?category=Kitchen"

# Get single product
curl $BASE/products/<productId>

# Create a product
curl -X POST $BASE/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Mug","price":24,"category":"Kitchen","description":"A nice mug","stock":10}'

# Delete a product
curl -X DELETE $BASE/products/<productId>
```

## Services (in build order)

- [x] Product Service
- [ ] Order Service
- [ ] Payment Service
- [ ] SQS wiring
- [ ] Frontend → S3 + CloudFront