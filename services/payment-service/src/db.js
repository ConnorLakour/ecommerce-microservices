const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");

const region = process.env.AWS_REGION || "us-east-1";

const dynamoClient = new DynamoDBClient({ region });
const db = DynamoDBDocumentClient.from(dynamoClient);

const PAYMENTS_TABLE = process.env.PAYMENTS_TABLE;
const ORDERS_TABLE   = process.env.ORDERS_TABLE;

if (!PAYMENTS_TABLE) console.warn("PAYMENTS_TABLE env var not set");
if (!ORDERS_TABLE)   console.warn("ORDERS_TABLE env var not set");

module.exports = { db, PAYMENTS_TABLE, ORDERS_TABLE };