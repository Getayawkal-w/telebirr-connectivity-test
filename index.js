
const https = require("node:https");
const http = require("node:http");
const crypto = require("node:crypto");

const BASE_URL =
  "https://developerportal.ethiotelebirr.et:38443/apiaccess/payment/gateway";

const TRANSACTION_REFERENCE = "DL626VQ6TY";

const config = {
  fabricAppId: process.env.TELEBIRR_FABRIC_APP_ID,
  appSecret: process.env.TELEBIRR_APP_SECRET,
  merchantAppId: process.env.TELEBIRR_MERCHANT_APP_ID,
  merchantCode: process.env.TELEBIRR_MERCHANT_CODE,
  privateKey: process.env.TELEBIRR_PRIVATE_KEY,
};

function normalizePrivateKey(key) {
  key = key.trim().replace(/\\n/g, "\n");

  if (key.includes("-----BEGIN")) {
    return key;
  }

  return crypto.createPrivateKey({
    key: Buffer.from(key.replace(/\s/g, ""), "base64"),
    format: "der",
    type: "pkcs8",
  });
}

function signRequestObject(requestObject) {
  const excludeFields = [
    "sign",
    "sign_type",
    "header",
    "refund_info",
    "openType",
    "raw_request",
    "biz_content",
  ];

  const fieldMap = {};

  for (const [key, value] of Object.entries(requestObject)) {
    if (!excludeFields.includes(key)) {
      fieldMap[key] = value;
    }
  }

  for (const [key, value] of Object.entries(
    requestObject.biz_content || {}
  )) {
    if (!excludeFields.includes(key)) {
      fieldMap[key] = value;
    }
  }

  const signOriginStr = Object.keys(fieldMap)
    .sort()
    .map((key) => `${key}=${fieldMap[key]}`)
    .join("&");

  return crypto.sign(
    "sha256",
    Buffer.from(signOriginStr, "utf8"),
    {
      key: normalizePrivateKey(config.privateKey),
      padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
      saltLength: 32,
    }
  ).toString("base64");
}

async function applyFabricToken() {
  const response = await fetch(
    BASE_URL + "/payment/v1/token",
    {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        "X-APP-Key": config.fabricAppId,
      },
      body: JSON.stringify({
        appSecret: config.appSecret,
      }),
      signal: AbortSignal.timeout(25000),
    }
  );

  const result = await response.json();

  console.log("FABRIC_TOKEN_RESULT=" + JSON.stringify({
    httpStatus: response.status,
    tokenReceived: Boolean(result.token),
    errorCode: result.errorCode || null,
  }));

  if (!response.ok || !result.token) {
    throw new Error("Fabric authentication failed");
  }

  return result.token;
}

async function queryOrder(token) {
  const requestBody = {
    timestamp: Math.floor(Date.now() / 1000).toString(),
    method: "payment.queryorder",
    nonce_str: crypto.randomBytes(16).toString("hex"),
    sign_type: "SHA256WithRSA",
    version: "1.0",
    biz_content: {
      appid: config.merchantAppId,
      merch_code: config.merchantCode,
      merch_order_id: TRANSACTION_REFERENCE,
    },
  };

  requestBody.sign = signRequestObject(requestBody);

  console.log("QUERY_ORDER_REQUEST=" + JSON.stringify({
    method: requestBody.method,
    reference: TRANSACTION_REFERENCE,
    signatureGenerated: Boolean(requestBody.sign),
  }));

  const started = Date.now();

  const response = await fetch(
    BASE_URL + "/payment/v1/merchant/queryOrder",
    {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        "X-APP-Key": config.fabricAppId,
        "Authorization": token,
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(25000),
    }
  );

  const result = await response.json();

  console.log("QUERY_ORDER_RESULT=" + JSON.stringify({
    httpStatus: response.status,
    elapsedMs: Date.now() - started,
    result: result.result || null,
    code: result.code || result.errorCode || null,
    message: result.msg || result.errorMsg || null,
    orderStatus: result.biz_content?.order_status || null,
    tradeStatus: result.biz_content?.trade_status || null,
    totalAmount: result.biz_content?.total_amount || null,
    currency: result.biz_content?.trans_currency || null,
    transactionId: result.biz_content?.trans_id || null,
    merchantOrderId:
      result.biz_content?.merch_order_id || null,
    responseFields: Object.keys(result),
  }));
}

async function runTest() {
  const missing = Object.entries(config)
    .filter(([key, value]) => !value)
    .map(([key]) => key);

  if (missing.length) {
    console.log("MISSING_CONFIG=" + JSON.stringify(missing));
    return;
  }

  try {
    const token = await applyFabricToken();
    await queryOrder(token);
  } catch (error) {
    console.log("TEST_ERROR=" + JSON.stringify({
      message: error.message,
      code: error.cause?.code || error.code || null,
    }));
  }
}

const port = Number(process.env.PORT || 10000);

http.createServer((req, res) => {
  res.writeHead(200, {
    "Content-Type": "application/json",
  });

  res.end(JSON.stringify({
    service: "Telebirr API Verification Test",
    status: "running",
    message: "Check Render logs for test results",
  }));
}).listen(port, "0.0.0.0", () => {
  console.log("Probe listening on " + port);
  runTest();
});
