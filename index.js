async function testFabricToken() {
  const appId = process.env.TELEBIRR_FABRIC_APP_ID;
  const appSecret = process.env.TELEBIRR_APP_SECRET;

  if (!appId || !appSecret) {
    console.log("FABRIC_TOKEN_TEST: Missing credentials");
    return;
  }

  const started = Date.now();

  try {
    const response = await fetch(
      TARGET_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-APP-Key": appId
        },
        body: JSON.stringify({ appSecret }),
        signal: AbortSignal.timeout(25000)
      }
    );

    const result = await response.json();

    console.log("FABRIC_TOKEN_RESULT=" + JSON.stringify({
      httpStatus: response.status,
      elapsedMs: Date.now() - started,
      tokenReceived: Boolean(result.token),
      effectiveDate: result.effectiveDate || null,
      expirationDate: result.expirationDate || null,
      responseFields: Object.keys(result),
      code: result.code || null
    }));

  } catch (error) {
    console.log("FABRIC_TOKEN_ERROR=" + JSON.stringify({
      message: error.message,
      code: error.cause?.code || null
    }));
  }
}
testFabricToken();
