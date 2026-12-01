import app from "./src/app.js";
import { config } from "./src/config/config.js";
import connectDB from "./src/config/db.js";
import { syncAllSubscriptions } from "./src/utils/billing.js";

await connectDB();
// create due subscription periods at startup and then every hour
const bill = () => syncAllSubscriptions().catch((e) => console.error("Billing run failed:", e));
await bill();
setInterval(bill, 60 * 60 * 1000);
app.listen(config.port, () => console.log(`Renoble API listening on port ${config.port}`));
