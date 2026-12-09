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
);
