/**
 * Razorpay backend for the DMC course checkout.
 *
 * Run:
 *   npm install express cors dotenv razorpay
 *   node server.js
 *
 * Secrets come from environment variables ONLY. Never hardcode them here,
 * never commit .env, and never send the key secret to the browser.
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const Razorpay = require('razorpay');

const {
  RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET,
  PORT = 3000,
  ALLOWED_ORIGIN = 'http://localhost:5500',
} = process.env;

if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
  console.error('Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET. See .env.example');
  process.exit(1);
}

const razorpay = new Razorpay({
  key_id: RAZORPAY_KEY_ID,
  key_secret: RAZORPAY_KEY_SECRET,
});

const app = express();
app.use(express.json());
app.use(cors({ origin: ALLOWED_ORIGIN }));

/**
 * Server-side price list. The browser sends a course ID, NOT an amount.
 * If you trust an amount sent from the client, a user can edit it to ₹1.
 * Amounts are in paise (₹1499 => 149900).
 */
const COURSES = {
  'basic':    { name: 'Basic Course',    amount: 149900 },
  'advanced': { name: 'Advanced Course', amount: 499900 },
  // add your real courses here
};

app.post('/api/create-order', async (req, res) => {
  try {
    const { course } = req.body;
    const item = COURSES[course];

    if (!item) {
      return res.status(400).json({ error: 'Unknown course' });
    }

    const order = await razorpay.orders.create({
      amount: item.amount,
      currency: 'INR',
      receipt: `rcpt_${course}_${Date.now()}`,
      notes: { course, courseName: item.name },
    });

    // Only the public key id goes to the browser — never the secret.
    res.json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: RAZORPAY_KEY_ID,
      courseName: item.name,
    });
  } catch (err) {
    console.error('create-order failed:', err);
    res.status(500).json({ error: 'Could not create order' });
  }
});

app.post('/api/verify-payment', async (req, res) => {
  try {
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return res.status(400).json({ verified: false, error: 'Missing fields' });
    }

    const expected = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(razorpay_signature, 'utf8');

    // timingSafeEqual throws on length mismatch, so guard first.
    const verified = a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!verified) {
      console.warn('Signature mismatch for order', razorpay_order_id);
      return res.status(400).json({ verified: false });
    }

    // Confirm with Razorpay that the payment actually captured.
    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    if (payment.status !== 'captured' && payment.status !== 'authorized') {
      return res.status(400).json({ verified: false, error: 'Payment not captured' });
    }

    // TODO: mark enrolment confirmed in your database here, keyed on
    // razorpay_order_id. Make it idempotent — this endpoint can be hit twice.

    res.json({ verified: true, orderId: razorpay_order_id });
  } catch (err) {
    console.error('verify-payment failed:', err);
    res.status(500).json({ verified: false, error: 'Verification error' });
  }
});

app.listen(PORT, () => {
  console.log(`Razorpay backend listening on http://localhost:${PORT}`);
});
