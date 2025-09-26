import express from "express";
import cloudinary from "../lib/cloudinary.js";
import Book from "../models/Book.js";
import protectRoute from "../middleware/auth.middleware.js";

const router = express.Router();

// --- POST => Create a new book ---
router.post("/", protectRoute, async (req, res) => {
  try {
    console.log("Received body length:", JSON.stringify(req.body).length);
    console.log("User ID:", req.user?._id);

    const { title, caption, rating, image } = req.body;

    // Validate required fields
    if (!title || !caption || !rating || !image) {
      return res.status(400).json({ message: "Please provide all fields" });
    }

    // Convert rating to number
    const numericRating = Number(rating);
    if (isNaN(numericRating)) {
      return res.status(400).json({ message: "Rating must be a number" });
    }

    // Optional: limit base64 size to 10 MB
    const maxSize = 10 * 1024 * 1024; // 10 MB
    if (image.length > maxSize) {
      return res.status(400).json({
        message: "Image too large. Please select a smaller image (max 10 MB).",
      });
    }

    // Upload image to Cloudinary
    let uploadResponse;
    if (image.startsWith("data:image")) {
      uploadResponse = await cloudinary.uploader.upload(image, {
        folder: "book-images", // organize images in Cloudinary
      });
    } else {
      uploadResponse = await cloudinary.uploader.upload(image);
    }

    const imageUrl = uploadResponse.secure_url;
    console.log("Cloudinary response:", imageUrl);

    // Save book to DB
    const newBook = new Book({
      title,
      caption,
      rating: numericRating,
      image: imageUrl,
      user: req.user._id,
    });

    await newBook.save();
    console.log("Book saved:", newBook);

    res.status(201).json(newBook);
  } catch (error) {
    console.error("Error creating book:", error);
    res.status(500).json({ message: error.message || "Internal Server Error" });
  }
});

// --- GET => Get all books with pagination ---
router.get("/", protectRoute, async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 2;
    const skip = (page - 1) * limit;

    const books = await Book.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("user", "username profileImage");

    const totalBooks = await Book.countDocuments();

    res.json({
      books,
      currentPage: page,
      totalBooks,
      totalPages: Math.ceil(totalBooks / limit),
    });
  } catch (error) {
    console.error("Error fetching books:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// --- GET => Get books of logged-in user ---
router.get("/user", protectRoute, async (req, res) => {
  try {
    const books = await Book.find({ user: req.user._id }).sort({
      createdAt: -1,
    });
    res.json(books);
  } catch (error) {
    console.error("Get user books error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// --- DELETE => Delete a book ---
router.delete("/:id", protectRoute, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    if (book.user.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    // Delete image from Cloudinary
    if (book.image && book.image.includes("cloudinary")) {
      try {
        const publicId = book.image.split("/").pop().split(".")[0];
        await cloudinary.uploader.destroy(publicId);
      } catch (deleteError) {
        console.log("Error deleting image from Cloudinary:", deleteError);
      }
    }

    await book.deleteOne();
    res.json({ message: "Book deleted successfully" });
  } catch (error) {
    console.error("Error deleting book:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
