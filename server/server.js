// DMC CENTER — Razorpay backend
// Creates orders and verifies payment signatures. The Key SECRET lives only
// here, read from an environment variable — it is never sent to the browser.

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const Razorpay = require('razorpay');

const app = express();

// Lock this down to your real site's domain(s) before going live, e.g.
// app.use(cors({ origin: ['https://your-domain.com'] }));
app.use(cors());
app.use(express.json());

if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
  console.error('Missing RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET environment variables. Check your .env file.');
  process.exit(1);
}

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// 1. Create an order before opening Razorpay Checkout on the front end.
app.post('/api/create-order', async (req, res) => {
  try {
    const { amount, currency = 'INR', course } = req.body;

    if (!amount || typeof amount !== 'number' || amount < 100) {
      return res.status(400).json({ error: 'Invalid amount (must be in paise, e.g. ₹1999 → 199900).' });
    }

    const order = await razorpay.orders.create({
      amount,
      currency,
      receipt: 'dmc_' + Date.now(),
      notes: { course: course || 'Unspecified course' }
    });

    res.json(order);
  } catch (err) {
    console.error('create-order error:', err);
    res.status(500).json({ error: 'Could not create order' });
  }
});

// 2. Verify the payment signature after Razorpay Checkout succeeds.
//    Never treat a client-side "success" callback as genuine on its own.
app.post('/api/verify-payment', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Missing payment fields' });
  }

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(razorpay_order_id + '|' + razorpay_payment_id)
    .digest('hex');

  if (expectedSignature === razorpay_signature) {
    // TODO: mark this order/enrollment as paid in your own database here,
    // e.g. save { razorpay_order_id, razorpay_payment_id, course, amount }.
    return res.json({ status: 'ok', verified: true });
  }

  res.status(400).json({ status: 'failed', verified: false });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log('DMC CENTER backend running on port ' + PORT));
