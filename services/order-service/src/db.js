const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");
const { SQSClient } = require("@aws-sdk/client-sqs");

const region = process.env.AWS_REGION || "us-east-1";

// Reuse clients across warm Lambda invocations
const dynamoClient = new DynamoDBClient({ region });
const db = DynamoDBDocumentClient.from(dynamoClient);
const sqs = new SQSClient({ region });

const TABLE = process.env.ORDERS_TABLE;
const QUEUE_URL = process.env.ORDER_QUEUE_URL;

if (!TABLE) console.warn("ORDERS_TABLE env var not set");
if (!QUEUE_URL) console.warn("ORDER_QUEUE_URL env var not set");

module.exports = { db, sqs, TABLE, QUEUE_URL };