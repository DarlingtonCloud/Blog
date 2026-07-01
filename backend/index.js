require("dotenv").config();
const express = require("express");
const cors = require("cors");

const categoriesRouter = require("./routes/categories");
const postsRouter = require("./routes/posts");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ status: "ok", message: "Blog API is running" });
});

app.use("/categories", categoriesRouter);
app.use("/posts", postsRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Generic error handler (catches anything that slips past try/catch)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Blog API listening on port ${PORT}`);
});
