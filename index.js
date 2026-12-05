import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import { MongoClient, ServerApiVersion, ObjectId } from "mongodb";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: { version: ServerApiVersion.v1, strict: true, deprecationErrors: true },
});

let studiosCollection;

async function run() {
  try {
    await client.connect();
    const db = client.db("studiospace");
    studiosCollection = db.collection("studios");
    await client.db("admin").command({ ping: 1 });
    console.log("✅ MongoDB connected");
  } catch (err) {
    console.error("❌ MongoDB error:", err.message);
  }
}
run();

app.get("/", (req, res) => {
  res.send({ message: "StudioSpace server is running 🎬" });
});

// ---------- STUDIOS ----------

// নতুন স্টুডিও যোগ
app.post("/studios", async (req, res) => {
  try {
    const studio = {
      ...req.body,
      rating: Number(req.body.rating) || 0,
      hourlyRate: Number(req.body.hourlyRate),
      securityDeposit: Number(req.body.securityDeposit),
      maxCapacity: Number(req.body.maxCapacity),
      createdAt: new Date(),
    };
    const result = await studiosCollection.insertOne(studio);
    res.status(201).send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to add studio" });
  }
});

// সব স্টুডিও (category, search, limit সহ)
app.get("/studios", async (req, res) => {
  try {
    const { category, search, limit, sort, ownerEmail } = req.query;
    const query = {};

    if (category) query.category = category;
    if (ownerEmail) query.ownerEmail = ownerEmail;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { location: { $regex: search, $options: "i" } },
      ];
    }

    let cursor = studiosCollection.find(query);
    if (sort === "rating") cursor = cursor.sort({ rating: -1 });
    else cursor = cursor.sort({ createdAt: -1 });
    if (limit) cursor = cursor.limit(Number(limit));

    res.send(await cursor.toArray());
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch studios" });
  }
});

// একটা স্টুডিও
app.get("/studios/:id", async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).send({ message: "Invalid studio id" });
    }
    const studio = await studiosCollection.findOne({
      _id: new ObjectId(req.params.id),
    });
    if (!studio) return res.status(404).send({ message: "Studio not found" });
    res.send(studio);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch studio" });
  }
});

// আপডেট
app.put("/studios/:id", async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).send({ message: "Invalid studio id" });
    }
    const { _id, ...data } = req.body;
    if (data.hourlyRate !== undefined) data.hourlyRate = Number(data.hourlyRate);
    if (data.securityDeposit !== undefined) data.securityDeposit = Number(data.securityDeposit);
    if (data.maxCapacity !== undefined) data.maxCapacity = Number(data.maxCapacity);

    const result = await studiosCollection.updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: data }
    );
    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to update studio" });
  }
});

// ডিলিট
app.delete("/studios/:id", async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).send({ message: "Invalid studio id" });
    }
    const result = await studiosCollection.deleteOne({
      _id: new ObjectId(req.params.id),
    });
    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to delete studio" });
  }
});

app.listen(port, () => console.log(`Server running on port ${port}`));