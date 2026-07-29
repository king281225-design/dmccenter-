# DMC CENTER — Razorpay Backend

A tiny server with two routes the landing page needs for secure payments:

- `POST /api/create-order` — creates a Razorpay order before Checkout opens
- `POST /api/verify-payment` — verifies the payment signature after Checkout succeeds

Your Razorpay **Key Secret** lives only in `.env` on this server. It is never sent to the browser.

## 1. Run it locally

```bash
cd server
npm install
npm start
```

The server starts on `http://localhost:4000` and reads credentials from `.env` (already filled in with the keys you gave me).

## 2. ⚠️ About the secret you shared in chat

Because the Key Secret was pasted into our conversation, treat it as **potentially exposed** — chat history may be stored. Once this backend is deployed and working, I'd recommend:

1. Go to the Razorpay Dashboard → Settings → API Keys
2. Regenerate (rotate) the Key Secret
3. Update `.env` here (and your hosting provider's environment variables) with the new secret

This costs a few minutes and closes the exposure.

## 3. Deploy it somewhere

Any Node host works — Render, Railway, Fly.io, a VPS, etc. General steps (example: Render):

1. Push this `server` folder to a **private** GitHub repo (`.env` is git-ignored automatically — never commit it)
2. Create a new Web Service on Render, connect the repo
3. Build command: `npm install` — Start command: `npm start`
4. Add environment variables in Render's dashboard (not in code):
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
5. Once deployed you'll get a URL like `https://dmc-backend.onrender.com`

## 4. Point the website at it

In `dmc-center-landing-page.html`, near the top, update:

```js
window.DMC_CONFIG = {
  RAZORPAY_KEY_ID: "rzp_live_R8noZ3gGk9IhNd",
  CREATE_ORDER_ENDPOINT: "https://dmc-backend.onrender.com/api/create-order",
  VERIFY_PAYMENT_ENDPOINT: "https://dmc-backend.onrender.com/api/verify-payment",
  ...
};
```

Once those two URLs are live and reachable, the "Enroll Now" buttons will automatically start creating real orders and verifying payments server-side — no other frontend changes needed (the checkout code already tries these endpoints first and falls back to a demo mode only if they're unreachable).

## 5. Lock down CORS (before going live)

In `server.js`, replace:

```js
app.use(cors());
```

with:

```js
app.use(cors({ origin: ['https://your-real-domain.com'] }));
```

so only your website can call these endpoints.
