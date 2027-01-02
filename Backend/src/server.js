require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");
const { checkPayouts } = require("./services/payouts");
const { checkRefunds } = require("./services/refunds");
const { giveLabels } = require("./services/labels");
const { failStuckLooks } = require("./services/tryon");
const { publishDue } = require("./services/socialPosts");
const { refresh } = require("./routes/marketingRoutes");

const MONEY_CHECK_MINUTES = 5;
const POST_CHECK_MINUTES = 1;
const MARKETING_REFRESH_MINUTES = 20;
// Free Render servers sleep after 15 minutes without a visit.
const STAY_AWAKE_MINUTES = 10;

const port = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.AUTH_SECRET) throw new Error("AUTH_SECRET is missing. Add it to Backend/.env.");
    console.log("Server starting...");
    console.log("MONGODB_URI configured:", Boolean(process.env.MONGODB_URI));
    console.log("AUTH_SECRET configured:", Boolean(process.env.AUTH_SECRET));

    await connectDB();
    // Orders from before labels existed.
    await giveLabels().catch((error) => console.error("Labels:", error.message));

    setInterval(async () => {
      try {
        await checkPayouts();
        await checkRefunds();
        await failStuckLooks();
        await giveLabels();
      } catch (error) {
        console.error("Money check failed:", error.message);
      }
    }, MONEY_CHECK_MINUTES * 60 * 1000);

    // Posts that came due while the server was asleep go out straight away.
    const post = () => publishDue().catch((error) => console.error("Posting failed:", error.message));
    post();
    setInterval(post, POST_CHECK_MINUTES * 60 * 1000);
    setInterval(() => refresh().catch((error) => console.error("Marketing:", error.message)), MARKETING_REFRESH_MINUTES * 60 * 1000);

    // A visit to our own public address, which Render fills in by itself.
    const publicUrl = process.env.RENDER_EXTERNAL_URL;
    if (publicUrl) {
      setInterval(() => {
        fetch(`${publicUrl}/api/health`, { signal: AbortSignal.timeout(30000) }).catch((error) => console.error("Stay awake:", error.message));
      }, STAY_AWAKE_MINUTES * 60 * 1000);
    }

    app.listen(port, () => {
      console.log(`Server running on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

startServer();
