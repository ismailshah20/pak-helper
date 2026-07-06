import axios from "axios";

async function main() {
  const apiKey = process.env.YOUCOM_API_KEY;
  if (!apiKey) {
    console.error("YOUCOM_API_KEY not set in environment.\n" +
      "  For Next.js apps: it auto-loads from .env.local\n" +
      "  For standalone scripts: run: export $(grep -v '^#' .env.local | xargs) && npx tsx check-balance.ts\n" +
      "  Or set the env var manually.");
    process.exit(1);
  }

  try {
    const res = await axios.get("https://api.you.com/v1/billing/account_balance", {
      headers: { "X-API-Key": apiKey },
      timeout: 10000,
    });
    const data = res.data;
    const balanceCents = data?.data?.attributes?.balance;
    if (balanceCents !== undefined) {
      const balanceUSD = (balanceCents / 100).toFixed(2);
      console.log(`Balance: $${balanceUSD} (${balanceCents} cents)`);
    } else {
      console.log("Response:", JSON.stringify(data, null, 2));
    }
  } catch (err: any) {
    console.error("Error:", err.message);
    if (err.response) {
      console.log("Status:", err.response.status);
      console.log("Data:", JSON.stringify(err.response.data));
    }
  }
}

main();
