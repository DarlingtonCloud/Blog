const express = require("express");
const router = express.Router();
const db = require("../db");

router.get("/", async (req, res) => {
  try {
    const categories = await db("categories").select("id", "title");
    res.json(categories);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

router.post("/", async (req, res) => {
  const { title } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: "title is required" });
  }
  try {
    const [id] = await db("categories").insert({ title: title.trim() });
    const category = await db("categories").where({ id }).first();
    res.status(201).json(category);
  } catch (err) {
    console.error(err);
    if (err.message && err.message.includes("UNIQUE")) {
      return res.status(409).json({ error: "Category already exists" });
    }
    res.status(500).json({ error: "Failed to create category" });
  }
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const postCount = await db("posts").where({ categoryId: id }).count("id as count").first();
    if (postCount.count > 0) {
      return res
        .status(400)
        .json({ error: "Cannot delete category with posts assigned to it" });
    }
    const deleted = await db("categories").where({ id }).del();
    if (!deleted) return res.status(404).json({ error: "Category not found" });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete category" });
  }
});

module.exports = router;
