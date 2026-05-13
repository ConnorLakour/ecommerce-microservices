const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");

// Reuse the client across warm Lambda invocations (outside the handler)
const client = new DynamoDBClient({ region: process.env.AWS_REGION || "us-east-1" });
const db = DynamoDBDocumentClient.from(client);

const TABLE = process.env.PRODUCTS_TABLE;
if (!TABLE) console.warn("PRODUCTS_TABLE env var not set");

module.exports = { db, TABLE };