
const http = require("node:http");

const API_URL = "https://links.et/api/verify";
const API_KEY = process.env.LINKS_ET_API_KEY;
const REFERENCE = "DL626VQ6TY";

async function verifyTransaction() {
  if (!API_KEY) {
    console.log("ERROR: Missing LINKS_ET_API_KEY");
    return;
  }

  const started = Date.now();

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": API_KEY,
      },
      body: JSON.stringify({
        reference: REFERENCE,
      }),
      signal: AbortSignal.timeout(60000),
    });

    const result = await response.json();

    console.log("VERIFICATION_RESULT=" + JSON.stringify({
      httpStatus: response.status,
      elapsedMs: Date.now() - started,
      ok: result.ok,
      provider: result.providerKey,
      cached: result.cached,
      error: result.error,
      history: result.history,
    }));

    console.log("FULL_RECEIPT_START");

    console.log(
      JSON.stringify(result.receipt, null, 2)
    );

    console.log("FULL_RECEIPT_END");

  } catch (error) {
    console.log("VERIFICATION_ERROR=" + JSON.stringify({
      message: error.message,
      code: error.cause?.code || null,
    }));
  }
}

const port = Number(process.env.PORT || 10000);

http.createServer((req, res) => {
  res.writeHead(200, {
    "Content-Type": "application/json",
  });

  res.end(JSON.stringify({
    service: "Telebirr Verification Research",
    status: "running",
  }));
}).listen(port, "0.0.0.0", () => {
  console.log("Probe listening on " + port);
  verifyTransaction();
});
