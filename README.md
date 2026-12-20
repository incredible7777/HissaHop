# HissaHop

**INT-03 · Split Bills** · React · Node.js · Express · MongoDB

HissaHop splits trip and household expenses among friends. Record who paid, see each person's share down to the last paisa, and settle the group with full or partial repayments.

[Local setup](#run-locally) · [Demo walkthrough](#try-it-in-two-minutes) · [Deployment](#deployment) · [API](#rest-api) · [Tests](#tests)

![HissaHop dashboard with group balances and recent activity](frontend/docs/home.png)

[Sign-in screen](frontend/docs/login.png) · [Group balances and activity](frontend/docs/group.png)

## Project structure

| Folder | Contents |
| --- | --- |
| [frontend/](frontend/) | React with Vite, components, styles, illustrations and browser tests |
| [backend/](backend/) | Express API, Mongoose models, demo data, split calculations and server tests |

One npm workspace links the two packages. The expense preview imports the pure split function from [backend/money.js](backend/money.js). Database access and signing keys stay on the server.

## Run locally

Install Node.js 22.12 or newer and start MongoDB. The app uses the `hissahop` database on `mongodb://127.0.0.1:27017` by default. To use an existing local database, set `MONGODB_URI` in `backend/.env` to its full URI, including the database name.

Clone the repository and start both services.

```sh
git clone https://github.com/incredible7777/HissaHop.git
cd HissaHop
npm ci
npm run seed
npm run dev
```

Open [the React app](http://127.0.0.1:5173). The dev command starts Vite and Express together. Vite proxies `/api` to the Express port, which defaults to 4000.

To work on one side at a time, run `npm run dev` inside `frontend/` or `backend/` after installing dependencies from the repository root. The browser needs the API running for sign-in.

For a single local server after installing and seeding, stop the dev command, run `npm run build`, then `npm start`. Visit [the built app](http://127.0.0.1:4000). Express serves both the UI and the API.

The seed command creates three demo profiles, three sample groups, expenses and a membership index. It records the initial setup so later runs preserve your changes and keep deleted groups deleted.

## Try it in two minutes

1. Choose **Atulya**. The initial dashboard shows ₹3,800.00 owed to Atulya in Goa and ₹725.00 owed by Atulya in Flat 402. The total is +₹3,075.00.
2. Create a group with Kabir and Riya. Add **Dinner** for ₹100, paid by Atulya. Check the preview, then save. Expand the entry to check the shares. Atulya's balance is +₹66.66.
3. Choose **Settle up**. Record ₹10.01 from Kabir to Atulya. Atulya's balance becomes +₹56.65. The expense total stays ₹100. Filter activity to **Payments** to see the repayment.
4. Use the profile menu to sign out. Choose Kabir to see the same trip from his perspective. Flat 402 is visible only to Atulya and Riya.

### Correct a trip or bill

Open a group and select **Edit group** to rename the trip, change its cover or add people. Under **Add members**, select any remaining profiles and choose **Save changes**. New members can see the history and start with a zero balance. Only future bills include them.

For example, Atulya and Kabir split a ₹100.01 taxi ride into ₹50.01 and ₹50.00. Adding Riya leaves those shares intact. The next ₹300 bill splits three ways at ₹100 each. Each bill stores its participants in order. For older bills, the server saves that list just before the first membership change.

Expand a bill in **Group activity** to see everyone's share. **Edit expense** changes the description, payer or amount and shows a split preview using the original participants. **Delete** asks for confirmation before removing the expense for all members.

Any group member can make corrections. Saved payments stay in the ledger because money has already changed hands. If a settled bill is reduced or removed, the updated balances may show that someone needs a refund.

**Delete a group.** Any group member can open **Edit group → Delete group**. The confirmation shows the bill and payment counts and warns about outstanding balances. Confirming permanently removes the group, expenses and payment records for everyone. Cancelling returns to the form with your unsaved changes intact.

## Deployment

Choose one setup. Render alone has the fewest moving parts. All three use the same Express routes and MongoDB data model.

| Setup | React | Express | Configuration |
| --- | --- | --- | --- |
| Render | Static files served by Express | Node web service | [render.yaml](render.yaml) |
| Vercel | Vite build | One Node function | [frontend/vercel.json](frontend/vercel.json) and [backend/vercel.js](backend/vercel.js) |
| Vercel + Render | Vite build on Vercel | Render web service | Set `VITE_API_URL` on Vercel |

### Database and environment

On MongoDB Atlas, give the database user read/write access to `hissahop` and allow network access from your backend. Set `MONGODB_URI` to the Atlas connection string with your credentials. The app selects `hissahop` on Atlas even if the URI names another database. The first seed creates the database and its collections. Keep credentials in the backend's environment settings. Never commit a local `.env` file.

| Variable | Where | Value |
| --- | --- | --- |
| `MONGODB_URI` | Backend | Required on cloud hosts. An Atlas URI such as `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority` needs no database path. |
| `JWT_SECRET` | Backend | Private random signing key shared across restarts and function instances. Render's Blueprint generates one. |
| `DEMO_PASSWORD` | Backend | Optional shared access code. Leave blank for one-click demo login. |
| `PORT` | Express | Defaults to 4000 locally. Render supplies its own port. |
| `VITE_API_URL` | React build | Only for separate hosting. Use the Render origin without `/api`. This value is public. |
| `CLIENT_ORIGIN` | Express | Optional. Blank, unset or `*` allows all browser origins. To restrict CORS, enter one exact origin such as `https://example.vercel.app`. |

To generate a signing key locally, run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and save the output only in the backend's secret settings.

### Render

1. Create a [Render Blueprint](https://render.com/docs/blueprint-spec) from this repository's `main` branch. Keep the repository root as the service directory and supply `MONGODB_URI` when prompted.
2. The Blueprint installs dependencies, builds React, runs the repeatable seed command and starts Express. It uses the [web service port](https://render.com/docs/web-services#port-binding) and checks `/api/health`.
3. Open the service URL. Leave both origin variables empty when the UI and API share this URL.

For manual setup use a Node web service, build command `npm ci --include=dev && npm run build`, start command `npm run seed && npm start`, and set both required backend variables.

### Vercel

1. Import the repository into Vercel. Set **Root Directory** to `frontend`, choose **Vite** and enable [Include source files outside of the Root Directory](https://vercel.com/docs/monorepos/monorepo-faq) so Vercel can read the backend workspace. Use the default npm install step, `npm run build` and output directory `dist`.
2. Set `MONGODB_URI` and `JWT_SECRET` in the target deployment environment. Leave `VITE_API_URL` empty.
3. Deploy and open `/api/users`. The [Node function](https://vercel.com/docs/functions/runtimes/node-js) initializes the sample data on first use and reuses the database connection on subsequent requests to that instance.

### Vercel + Render

1. Set up Render as above. Copy its HTTPS origin.
2. Use the Vercel root and build settings from step 1 above. Set `VITE_API_URL` to the Render origin and deploy. The browser contacts Render directly. Keep the database URI and signing key on Render only.
3. The API accepts requests from any browser origin by default, including Vercel previews and localhost. If Render already has a specific `CLIENT_ORIGIN`, replace it with `*` and redeploy. Rebuild the frontend whenever you change `VITE_API_URL`.

**Verify the deployment.** Open `/api/health` on the backend and look for `{"status":"ok"}`. Open the frontend, sign in as Atulya, and reload after creating a group. Check that `VITE_API_URL` points to the backend without a path. CORS does not change JWT checks, group permissions or the Atlas network access list.

## Implementation

- **Frontend** — React with Vite, locally bundled fonts, Lucide icons and custom SVG covers. The app uses native dialogs, submission states, success confirmations, validation messages, search and activity filters.
- **Backend** — Express with Mongoose. [Routes](backend/routes/groups.js) connect requests to the [group controller](backend/controllers/groups.js). [Middleware](backend/middleware/auth.js) verifies the eight-hour JWT and checks membership before access. The browser keeps the token in session storage.
- **Data** — The [database configuration](backend/config/db.js) registers User and Group models. [Expense and Payment schemas](backend/models/) are embedded in each group so a single save can validate the changes and check the group revision. Existing string IDs, member order and transaction dates are preserved.
- **Settlement suggestions** — Match the largest outstanding debtor with the largest creditor first. Transfer the smaller of the two outstanding amounts, then move past any cleared balance. Repeat until everyone is even. Partial payments work too. A payment records money already exchanged outside the app.

### How does an uneven split work, and why must it add up exactly?

Divide the amount in paise by the member count and round down. Give one extra paisa to each of the first few members until the remainder is gone. The saved member order makes the result repeatable. For ₹100 among three people, 10,000 paise becomes 3,334 + 3,333 + 3,333. If everyone received a share of 3,333 paise, the payer would still be owed a paisa that nobody owes. Keeping the sum exact ensures all balances add to zero.

### Are balances stored or calculated?

The server recalculates balances from the expense and payment history. Each person gets credit for bills they paid and repayments they sent, then owes their share of expenses and gives up credit for repayments received. For example, a ₹30 payment from Kabir to Atulya increases Kabir's balance by ₹30 and reduces Atulya's by ₹30.

This keeps one source of truth and avoids updating a separate balance record after each write. Reads become more expensive as the history grows. For larger groups, a cached balance with periodic checks against the history could improve read performance.

## REST API

All paths start with `/api`. Send JSON and include `Authorization: Bearer <token>` on all group requests.

| Method | Path | Input or result |
| --- | --- | --- |
| GET | `/health` | Pings MongoDB and returns the service status |
| GET | `/users` | Demo profile IDs, names and password requirement |
| POST | `/login` | `{"userId":"atulya"}` returns a JWT and user ID. Include `password` if configured. |
| GET | `/groups` | Signed-in user's groups, newest update first, with data for the activity feed |
| POST | `/groups` | `{"name":"Goa Trip","memberIds":["kabir","riya"],"cover":"coast"}` |
| GET | `/groups/:id` | Expenses newest first, shares, payments, signed balances and suggested transfers |
| PATCH | `/groups/:id` | Update name, cover or add profiles, e.g. `{"name":"Goa weekend","cover":"coast","addMemberIds":["riya"]}`. Include only new member IDs. |
| DELETE | `/groups/:id` | Permanently remove the group and its history. Returns the group ID and `deleted: true`. |
| POST | `/groups/:id/expenses` | `{"description":"Dinner","amount":90000,"paidBy":"atulya"}` |
| PATCH | `/groups/:id/expenses/:expenseId` | Change any of `description`, `amount` or `paidBy` |
| DELETE | `/groups/:id/expenses/:expenseId` | Remove one expense and return the recalculated group |
| POST | `/groups/:id/payments` | `{"from":"kabir","to":"atulya","amount":30000}` |

Group writes return status 201 for creation and 200 for edits or deletions. The UI sends the displayed group revision in the `If-Match` header, for example `If-Match: "3"`. Invalid input returns 400 with a message. Missing or expired tokens return 401, non-members receive 403, missing groups or expenses return 404 and conflicting writes return 409. After a conflict, reload the page and review the updated balances before retrying.

## Tests

| Command | Scope |
| --- | --- |
| `node --test backend/tests/money.test.js` | Exact splits, rounding, repayment signs, zero-sum balances and suggested transfers |
| `npm test` | Money tests and an API lifecycle against MongoDB, including invalid requests and member-only access |
| `npm run test:ui` | Production build and Playwright walkthroughs at 1440px and 390px, including edits, cancelled and confirmed deletions, and settlement |
| `npm run format` | Format application and test code with Prettier |

API and browser tests use separate, randomly named databases on the configured MongoDB server and remove those databases after the tests. Use a local test server with permission to create and drop test databases. The browser tests use installed Chrome by default. Set `BROWSER_CHANNEL=msedge` to use installed Edge.

## Assumptions and scope

- This is a demo with selectable profiles. Anyone who can sign in can act as any of the three users and change shared data. Use sample expenses only. A shared password limits access without verifying individual identities. Locally, omitting `JWT_SECRET` generates a temporary key each time Express starts.
- The creator is first in the group and must choose at least one other unique member. Members can add remaining profiles later. Removing individual members is unsupported. Valid expenses range from ₹1 to ₹1,00,000.
- Any member can log an expense or record a payment for other members of the same group. Payments can start at one paisa and cannot exceed either party's outstanding balance. Positive balances mean money is owed to that member.
- All mandatory features and all four bonus features are implemented. The app does not process real payments. For a public launch, the first changes would be individual authentication, payment confirmation by both parties and a separate paginated transaction collection to keep group documents small.
