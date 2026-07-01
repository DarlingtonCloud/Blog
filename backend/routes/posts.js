const express = require("express");
const router = express.Router();
const db = require("../db");

async function attachExtras(posts, commentLimit) {
  if (posts.length === 0) return [];

  const postIds = posts.map((p) => p.id);

  const allComments = await db("comments")
    .whereIn("postId", postIds)
    .orderBy("created_at", "asc");

  const commentsByPost = {};
  allComments.forEach((c) => {
    if (!commentsByPost[c.postId]) commentsByPost[c.postId] = [];
    commentsByPost[c.postId].push({
      id: c.id,
      username: c.username,
      comment: c.comment,
      createdAt: c.created_at,
    });
  });

  return posts.map((post) => {
    const allForPost = commentsByPost[post.id] || [];
    const limited =
      commentLimit != null ? allForPost.slice(0, Number(commentLimit)) : allForPost;
    return {
      id: post.id,
      title: post.title,
      postContent: post.postContent,
      category: post.categoryTitle || "Uncategorized",
      categoryId: post.categoryId,
      likes: post.likes,
      createdAt: post.created_at,
      comments: limited,
      commentCount: allForPost.length,
    };
  });
}

router.get("/", async (req, res) => {
  const { groupby, sort, order, commentLimit } = req.query;
  const sortOrder = order === "asc" ? "asc" : "desc";

  try {
    let query = db("posts")
      .select(
        "posts.id",
        "posts.title",
        "posts.postContent",
        "posts.categoryId",
        "posts.likes",
        "posts.created_at",
        "categories.title as categoryTitle",
      )
      .leftJoin("categories", "posts.categoryId", "categories.id");

    if (sort === "likes") {
      query = query.orderBy("posts.likes", sortOrder);
    } else if (sort === "comments") {
      query = db("posts")
        .select(
          "posts.id",
          "posts.title",
          "posts.postContent",
          "posts.categoryId",
          "posts.likes",
          "posts.created_at",
          "categories.title as categoryTitle",
        )
        .leftJoin("categories", "posts.categoryId", "categories.id")
        .leftJoin("comments", "posts.id", "comments.postId")
        .groupBy("posts.id")
        .orderByRaw(`COUNT(comments.id) ${sortOrder}`);
    } else {
      query = query.orderBy("posts.created_at", "desc");
    }

    const posts = await query;
    const withExtras = await attachExtras(posts, commentLimit);

    if (groupby === "category") {
      const grouped = {};
      withExtras.forEach((post) => {
        const key = post.category || "Uncategorized";
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(post);
      });
      return res.json(grouped);
    }

    res.json(withExtras);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch posts" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const post = await db("posts")
      .select(
        "posts.id",
        "posts.title",
        "posts.postContent",
        "posts.categoryId",
        "posts.likes",
        "posts.created_at",
        "categories.title as categoryTitle",
      )
      .leftJoin("categories", "posts.categoryId", "categories.id")
      .where("posts.id", req.params.id)
      .first();

    if (!post) return res.status(404).json({ error: "Post not found" });

    const [withExtras] = await attachExtras([post], null);
    res.json(withExtras);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch post" });
  }
});

router.post("/create", async (req, res) => {
  const { title, postContent, categoryId } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: "title is required" });
  }
  if (!postContent || !postContent.trim()) {
    return res.status(400).json({ error: "postContent is required" });
  }
  try {
    const [id] = await db("posts").insert({
      title: title.trim(),
      postContent: postContent.trim(),
      categoryId: categoryId || null,
      likes: 0,
    });
    const post = await db("posts").where({ id }).first();
    res.status(201).json(post);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create post" });
  }
});

router.put("/:id", async (req, res) => {
  const { title, postContent, categoryId } = req.body;
  try {
    const updated = await db("posts")
      .where({ id: req.params.id })
      .update({
        ...(title !== undefined && { title }),
        ...(postContent !== undefined && { postContent }),
        ...(categoryId !== undefined && { categoryId }),
        updated_at: db.fn.now(),
      });
    if (!updated) return res.status(404).json({ error: "Post not found" });
    const post = await db("posts").where({ id: req.params.id }).first();
    res.json(post);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update post" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const commentCount = await db("comments")
      .where({ postId: req.params.id })
      .count("id as count")
      .first();

    if (commentCount.count >= 5) {
      return res
        .status(400)
        .json({ error: "Cannot delete a post with 5 or more comments" });
    }

    const deleted = await db("posts").where({ id: req.params.id }).del();
    if (!deleted) return res.status(404).json({ error: "Post not found" });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete post" });
  }
});

router.patch("/:id/like", async (req, res) => {
  try {
    const post = await db("posts").where({ id: req.params.id }).first();
    if (!post) return res.status(404).json({ error: "Post not found" });

    await db("posts")
      .where({ id: req.params.id })
      .update({ likes: post.likes + 1 });

    const updated = await db("posts").where({ id: req.params.id }).first();
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to like post" });
  }
});

router.post("/:id/comments", async (req, res) => {
  const { username, comment } = req.body;
  if (!username || !username.trim()) {
    return res.status(400).json({ error: "username is required" });
  }
  if (!comment || !comment.trim()) {
    return res.status(400).json({ error: "comment is required" });
  }
  try {
    const post = await db("posts").where({ id: req.params.id }).first();
    if (!post) return res.status(404).json({ error: "Post not found" });

    const [id] = await db("comments").insert({
      postId: req.params.id,
      username: username.trim(),
      comment: comment.trim(),
    });
    const newComment = await db("comments").where({ id }).first();
    res.status(201).json(newComment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add comment" });
  }
});

router.get("/:id/comments", async (req, res) => {
  try {
    const comments = await db("comments")
      .where({ postId: req.params.id })
      .orderBy("created_at", "asc");
    res.json(comments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch comments" });
  }
});

module.exports = router;
