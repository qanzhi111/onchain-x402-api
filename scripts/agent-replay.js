// 重放演示：同一笔 tx 再调一次，服务端应当拒绝。
// 用法：node agent-replay.js <txHash> <端点路径>

const { ethers } = require("ethers");

const API = process.env.API || "https://api.pixshrinks.com";
const ADDR = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

(async () => {
  const txHash = process.argv[2];
  const route = process.argv[3] || "/api/security/token";
  if (!txHash) {
    console.log("用法：node agent-replay.js <txHash> <端点路径>");
    process.exit(2);
  }

  const res = await fetch(`${API}${route}/${ADDR}`, { headers: { "X-HSK-PAYMENT": txHash } });
  const body = await res.text();
  console.log("replay status :", res.status);
  console.log("body          :", body.slice(0, 260));

  // 再演示一次「端点绑定」：付了 A 端点的钱，不能换 B 端点的数据
  const other = route.endsWith("token") ? "/api/crypto/market" : "/api/security/token";
  const res2 = await fetch(`${API}${other}/${other.endsWith("market") ? "" : ADDR}`.replace(/\/$/, ""), {
    headers: { "X-HSK-PAYMENT": txHash },
  });
  console.log("");
  console.log("换个端点用同一笔付款 :", res2.status);
  console.log("body                 :", (await res2.text()).slice(0, 160));
})().catch((e) => { console.error("ERR", e.shortMessage || e.message); process.exit(1); });
