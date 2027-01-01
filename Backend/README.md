# Sahanvi Backend

## MongoDB Setup

The backend expects MongoDB from `MONGODB_URI` in `.env`.

For this project, `.env` is configured for MongoDB Atlas and the database name is `sahanvi_handlooms`.

Run these commands after MongoDB is installed and running:

```powershell
cd Q:\Sahanvi\Backend
npm.cmd run setup:db
npm.cmd run seed:admins
npm.cmd start
```

`setup:db` creates/initializes the database collections and indexes.

`seed:admins` creates the approved admin users from `.env`.

If you change MongoDB Atlas users or clusters later, replace `MONGODB_URI` in `.env` with the new Atlas connection string, then run the same commands.

## Optional Docker MongoDB

If Docker is available, you can start MongoDB with:

```powershell
cd Q:\Sahanvi\Backend
docker compose up -d
npm.cmd run setup:db
npm.cmd run seed:admins
npm.cmd start
```

## Marketplace

Sellers apply at `/sell`, and manage sarees, orders and bank details at `/vendor`. Admins work at `/admin`.

1. The customer pays Sahanvi. Prices and stock are always read from the database.
2. The order is split into one fulfilment per seller, with the commission fixed at that moment.
3. The seller dispatches with a tracking number.
4. The customer or an admin confirms delivery, which starts the 24-hour return window.
5. After that the seller can withdraw. If the customer asked for a return, the money stays with Sahanvi; the admin approves it and refunds within 7 days.

Sellers apply with business, PAN, bank and sample details. An admin must complete every check, and verify the bank account, before approving. PAN and account numbers are encrypted, and document photos are private files with 10-minute links for admins only.

Sellers can never confirm their own deliveries. Changing a bank account needs admin verification again.

Sellers pay the GST, so the GST collected from the customer is included in their payout. Commission is worked out on the price before GST.

Commission depends on each saree's price. Admins edit the standard price bands, or give one seller their own, under Sellers. Changes apply to orders paid afterwards.

### Instant withdrawals

These use Razorpay Route, which Razorpay must enable on your account (it has eligibility rules, including turnover).

1. In Razorpay, open Route > Accounts and add each seller. Copy the `acc_...` ID into the seller's card in admin.
2. Verify the seller's bank account in admin. It must match the one in Razorpay. If a seller changes it, update Razorpay before verifying again.
3. Add `transfer.processed`, `transfer.failed`, `refund.processed` and `refund.failed` to the webhook.

For sellers without an account ID, a withdrawal is a request: the admin pays by bank and records the UTR. A transfer or refund with an unclear result is checked with Razorpay before anything is sent again.

### Settings (Backend/.env)

| Name | Needed | Purpose |
| --- | --- | --- |
| `AUTH_SECRET` | yes | Signs logins. Use a new long random value. |
| `BANK_DATA_KEY` | yes | Encrypts seller account numbers. 32+ random characters. Keep a safe copy: if it is lost, saved account numbers cannot be read. |
| `RAZORPAY_WEBHOOK_SECRET` | yes | From Razorpay, for a `payment.captured` webhook to `/api/payments/webhook`. |
| `GEMINI_API_KEY` | no | From Google AI Studio, on a project with billing on, for the "See it on you" try-on. It stays hidden until this and the price are set. |
| `TRYON_PRICE` | no | What a customer pays for a pack of try-on pictures, in whole rupees. |
| `TRYON_PICTURES` | no | Pictures in a pack. Default 5. Each costs about $0.034 at Google. |
| `RETURN_WINDOW_HOURS` | no | Default 24, matching the return policy page. |

### Try it locally

`npm run demo` here, then `npm run demo` in `Frontend`, and open http://localhost:3111. It uses a throwaway database, and never real payments or email. Run the tests with `npm test`.
