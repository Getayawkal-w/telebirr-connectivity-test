
const http = require("node:http");
const dns = require("node:dns").promises;
const net = require("node:net");
const tls = require("node:tls");

const HOST = "superapp.ethiomobilemoney.et";
const PORT = 38443;

async function testDns() {
  try {
    const records = await dns.lookup(HOST, {
      all: true
    });

    return { ok: true, records };

  } catch (error) {
    return {
      ok: false,
      code: error.code,
      message: error.message
    };
  }
}

function testConnection(useTls) {
  return new Promise((resolve) => {
    const started = Date.now();

    const options = {
      host: HOST,
      port: PORT,
    };

    const socket = useTls
      ? tls.connect({
          ...options,
          servername: HOST,
          rejectUnauthorized: true,
        })
      : net.connect(options);

    let finished = false;

    function finish(result) {
      if (finished) return;
      finished = true;
      socket.destroy();

      resolve({
        ...result,
        elapsedMs: Date.now() - started
      });
    }

    socket.setTimeout(15000);

    socket.once(
      useTls ? "secureConnect" : "connect",
      () => {
        const result = {
          ok: true,
          remoteAddress: socket.remoteAddress,
          remotePort: socket.remotePort,
        };

        if (useTls) {
          const cert = socket.getPeerCertificate();

          result.authorized = socket.authorized;
          result.protocol = socket.getProtocol();
          result.subject = cert.subject?.CN;
          result.issuer = cert.issuer?.CN;
          result.validTo = cert.valid_to;
        }

        finish(result);
      }
    );

    socket.once("timeout", () => {
      finish({
        ok: false,
        code: "TIMEOUT"
      });
    });

    socket.once("error", (error) => {
      finish({
        ok: false,
        code: error.code,
        message: error.message
      });
    });
  });
}

async function runProbe() {
  const dnsResult = await testDns();
  const tcpResult = await testConnection(false);
  const tlsResult = await testConnection(true);

  console.log(
    "PRODUCTION_GATEWAY_RESULT=" +
    JSON.stringify({
      host: HOST,
      port: PORT,
      dnsResult,
      tcpResult,
      tlsResult
    })
  );
}

const port = Number(process.env.PORT || 10000);

http.createServer((req, res) => {
  res.writeHead(200, {
    "Content-Type": "application/json"
  });

  res.end(JSON.stringify({
    status: "running"
  }));
}).listen(port, "0.0.0.0", () => {
  console.log("Probe listening on " + port);
  runProbe();
});
