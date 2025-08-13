const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const { userModal } = require("../backend/Models/user");
require("dotenv").config();

const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

const app = express();
app.use(cors());
app.use(express.json());


const ProductSchema = new mongoose.Schema({
  image: String,
  name: String,
  price: Number,
  rating: Number,
}, { collection: "products" });

const Product = mongoose.model("Product", ProductSchema);


mongoose
  .connect(
    "mongodb+srv://amanikakara:amanikakara1234@cluster0.jqwufpa.mongodb.net/airbnbDB?retryWrites=true&w=majority&appName=Cluster0"
  )
  .then(() => {
    console.log("DB connected successfully!!!");
    console.log("Connected to DB:", mongoose.connection.name);
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
  });


app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password } = req.body;
    const existingUser = await userModal.findOne({ email });
    if (existingUser) throw new Error("User already registered");

    const salt = await bcrypt.genSalt();
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await userModal.create({
      ...req.body,
      password: hashedPassword,
    });

    res.status(201).json({ message: "Registered successfully!", data: newUser });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post("/loginUser", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await userModal.findOne({ email });
    if (!user) throw new Error("User not registered");

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw new Error("Password incorrect");

    res.json({ data: user });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});


app.get("/api/products", async (req, res) => {
  try {
    const products = await Product.find();
    console.log("Fetched from DB:", products);
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


app.get("/api/products/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


app.post("/api/products", async (req, res) => {
  try {
    const newProduct = new Product(req.body);
    await newProduct.save();
    res.status(201).json(newProduct);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


app.put("/api/products/:id", async (req, res) => {
  try {
    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    if (!updatedProduct) return res.status(404).json({ message: "Product not found" });
    res.json(updatedProduct);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


app.delete("/api/products/:id", async (req, res) => {
  try {
    const deletedProduct = await Product.findByIdAndDelete(req.params.id);
    if (!deletedProduct) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post('/create-payment-intent', async (req, res) => {
  try {
    const { items } = req.body;
    console.log("Items received:", items);

    if (!items || !Array.isArray(items)) {
      return res.status(400).json({ error: "Invalid items payload" });
    }


    const calculateOrderAmount = (items) => {
      return items.reduce((total, item) => {
        const priceInRupees = item.price || item.amount || 0;
        return total + priceInRupees * item.quantity * 100;
      }, 0);
    };

    const amount = calculateOrderAmount(items);
    console.log("Calculated amount:", amount);

    if (amount < 5000) { 
      throw new Error('Minimum amount should be ₹50. Please add more items.');
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'inr',
      automatic_payment_methods: { enabled: true }
    });

    res.send({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    console.error("Stripe Error:", error.message);
    res.status(400).send({ error: { msg: error.message } });
  }
});



app.post('/create-checkout-session', async (req, res) => {
  try {
    const { items } = req.body;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: items.map(item => ({
        price_data: {
          currency: 'inr',
          product_data: {
            name: item.name,
          },
          unit_amount: item.amount * 100, 
        },
        quantity: item.quantity,
      })),
      mode: 'payment',
      success_url: `${req.headers.origin}/success`,
      cancel_url: `${req.headers.origin}/cancel`,
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error("Checkout Session Error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 7500;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
