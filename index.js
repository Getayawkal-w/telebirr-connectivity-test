const dns = require('dns');
const net = require('net');
const tls = require('tls');
const https = require('https');
const http = require('http');

const TARGET_HOST = 'developerportal.ethiotelebirr.et';
const TARGET_PORT = 38443;
const TARGET_PATH = '/apiaccess/payment/gateway/payment/v1/token';
const TARGET_URL = `https://${TARGET_HOST}:${TARGET_PORT}${TARGET_PATH}`;
const CONNECT_TIMEOUT_MS = 15000;
const TOTAL_TIMEOUT_MS = 25000;

async function testDns() {
  const t0 = Date.now();
  try {
    const records = await dns.promises.lookup(TARGET_HOST, { all: true });
    return { ok: true, elapsedMs: Date.now() - t0, records };
  } catch (err) {
    return { ok: false, elapsedMs: Date.now() - t0, code: err.code || null, error: err.message };
  }
}

function testTcp() {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const socket = net.connect({ host: TARGET_HOST, port: TARGET_PORT, timeout: CONNECT_TIMEOUT_MS });
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(res);
    };
    socket.on('connect', () => {
      finish({
        ok: true,
        elapsedMs: Date.now() - t0,
        remoteAddress: socket.remoteAddress,
        remotePort: socket.remotePort,
      });
    });
    socket.on('timeout', () => {
      finish({ ok: false, elapsedMs: Date.now() - t0, code: 'TCP_TIMEOUT', error: 'TCP connect timed out after 15000ms' });
    });
    socket.on('error', (err) => {
      finish({ ok: false, elapsedMs: Date.now() - t0, code: err.code || 'TCP_ERROR', error: err.message });
    });
  });
}

function testTls() {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const socket = tls.connect({
      host: TARGET_HOST,
      port: TARGET_PORT,
      servername: TARGET_HOST,
      rejectUnauthorized: true,
      timeout: CONNECT_TIMEOUT_MS,
    });
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(res);
    };
    socket.on('secureConnect', () => {
      const cert = socket.getPeerCertificate();
      finish({
        ok: true,
        elapsedMs: Date.now() - t0,
        authorized: socket.authorized,
        authorizationError: socket.authorizationError || null,
        protocol: socket.getProtocol(),
        subjectCN: cert?.subject?.CN || null,
        issuerO: cert?.issuer?.O || null,
        validTo: cert?.valid_to || null,
      });
    });
    socket.on('timeout', () => {
      finish({ ok: false, elapsedMs: Date.now() - t0, code: 'TLS_TIMEOUT', error: 'TLS handshake timed out after 15000ms' });
    });
    socket.on('error', (err) => {
      finish({ ok: false, elapsedMs: Date.now() - t0, code: err.code || 'TLS_ERROR', error: err.message });
    });
  });
}

function testHttpsGet() {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };
    const totalTimer = setTimeout(() => {
      req.destroy(new Error('Total HTTPS GET timeout after 25000ms'));
    }, TOTAL_TIMEOUT_MS);

    const req = https.get(TARGET_URL, { rejectUnauthorized: true, timeout: CONNECT_TIMEOUT_MS }, (res) => {
      let bodyLen = 0;
      res.on('data', (chunk) => {
        bodyLen += chunk.length;
      });
      res.on('end', () => {
        clearTimeout(totalTimer);
        finish({
          ok: true,
          elapsedMs: Date.now() - t0,
          statusCode: res.statusCode,
          statusMessage: res.statusMessage,
          tlsAuthorized: res.socket?.authorized ?? null,
          bodyBytes: bodyLen,
        });
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error('HTTPS socket timeout after 15000ms'));
    });

    req.on('error', (err) => {
      clearTimeout(totalTimer);
      finish({ ok: false, elapsedMs: Date.now() - t0, code: err.code || 'HTTPS_ERROR', error: err.message });
    });
  });
}

async function runProbe() {
  const startedAt = new Date().toISOString();
  const dnsResult = await testDns();
  const tcpResult = await testTcp();
  const tlsResult = await testTls();
  const httpsGetResult = await testHttpsGet();
  const report = {
    startedAt,
    target: TARGET_URL,
    renderRegion: process.env.RENDER_REGION || 'unknown',
    renderServiceType: process.env.RENDER_SERVICE_TYPE || 'unknown',
    nodeVersion: process.version,
    dnsResult,
    tcpResult,
    tlsResult,
    httpsGetResult,
  };
  console.log('TELEBIRR_PROBE_RESULT=' + JSON.stringify(report));
  return report;
}

const port = Number(process.env.PORT || 0);
if (port > 0) {
  let cachedPromise = runProbe();
  const server = http.createServer(async (req, res) => {
    if (req.url === '/' || req.url === '/probe') {
      const result = await cachedPromise;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result, null, 2));
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });
  server.listen(port, () => console.log(`Probe listening on ${port}`));
} else {
  runProbe().then(() => process.exit(0));
}

const receiptProbeExec = require("node:child_process").exec;

receiptProbeExec(
  "curl -v --connect-timeout 15 --max-time 20 http://transactioninfo.ethiotelecom.et/; " +
  "curl -v --connect-timeout 15 --max-time 20 https://transactioninfo.ethiotelecom.et/",
  { timeout: 45000 },
  (error, stdout, stderr) => {
    console.log("RECEIPT_GATEWAY_PROBE_START");
    console.log(stdout);
    console.log(stderr);
    console.log("RECEIPT_GATEWAY_PROBE_END");
  }
)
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
