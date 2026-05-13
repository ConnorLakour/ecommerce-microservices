/**
 * Seed script — run locally to populate your DynamoDB table with sample data.
 *
 * Usage:
 *   PRODUCTS_TABLE=products-dev node seed.js
 *
 * Requires AWS credentials configured (aws configure or env vars).
 */

const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, BatchWriteCommand } = require("@aws-sdk/lib-dynamodb");
const { v4: uuidv4 } = require("uuid");

const TABLE = process.env.PRODUCTS_TABLE;
if (!TABLE) { console.error("Set PRODUCTS_TABLE env var"); process.exit(1); }

const client = new DynamoDBClient({ region: process.env.AWS_REGION || "us-east-1" });
const db = DynamoDBDocumentClient.from(client);

const now = new Date().toISOString();

const PRODUCTS = [
  { name: "Ceramic Pour-Over Set",  price: 68,  category: "Kitchen",     stock: 12, description: "Handcrafted ceramic dripper with matching carafe. Brews 2–4 cups." },
  { name: "Merino Wool Beanie",      price: 42,  category: "Apparel",     stock: 34, description: "100% superfine merino. Rib-knit cuff, no itch, all season." },
  { name: "Leather Card Wallet",     price: 55,  category: "Accessories", stock: 8,  description: "Vegetable-tanned full-grain leather. 4 card slots, slim profile." },
  { name: "Beeswax Candle Trio",     price: 36,  category: "Home",        stock: 20, description: "Pure beeswax, cotton wick. 40hr burn each. Cedar, amber, neroli." },
  { name: "Linen Tote Bag",          price: 29,  category: "Accessories", stock: 50, description: "Stone-washed linen, reinforced handles. 18L capacity." },
  { name: "Brass Desk Lamp",         price: 120, category: "Home",        stock: 5,  description: "Adjustable arm, warm 2700K LED. Solid brass with matte finish." },
];

async function seed() {
  const items = PRODUCTS.map((p) => ({
    PutRequest: {
      Item: { productId: uuidv4(), ...p, createdAt: now, updatedAt: now },
    },
  }));

  await db.send(new BatchWriteCommand({ RequestItems: { [TABLE]: items } }));
  console.log(`✓ Seeded ${items.length} products into ${TABLE}`);
}

seed().catch((err) => { console.error(err); process.exit(1); });