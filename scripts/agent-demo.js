// agent 演示：付一次款，换一次数据。
// 用法：node agent-demo.js <钱包私钥文件> <端点路径> <HSK 金额>
// 例：node agent-demo.js agent-key.txt /api/security/token 0.05

const fs = require("fs");
const { ethers } = require("ethers");

const RPC = process.env.HSK_RPC || "https://mainnet.hsk.xyz";
const LEDGER = process.env.HSK_CONTRACT;
const API = process.env.API || "https://api.pixshrinks.com";
const ADDR = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

const ABI = [
  "function pay(bytes32 nonce, bytes32 endpointId) payable",
  "function totalReceived() view returns (uint256)",
  "function paidBy(address) view returns (uint256)",
  "event Paid(address indexed agent, bytes32 indexed nonce, bytes32 endpointId, uint256 amount, uint256 at)",
];

(async () => {
  const keyArg = process.argv[2] || "agent-key.txt";
  const route = process.argv[3] || "/api/security/token";
  const price = process.argv[4] || "0.05";

  if (!LEDGER) {
    console.log("缺 HSK_CONTRACT 环境变量（当前链上的会计合约地址）");
    process.exit(2);
  }

  const pk = fs.readFileSync(keyArg, "utf8").trim();
  const provider = new ethers.JsonRpcProvider(RPC, undefined, { staticNetwork: true });
  const wallet = new ethers.Wallet(pk, provider);
  const ledger = new ethers.Contract(LEDGER, ABI, wallet);

  const nonce = ethers.keccak256(ethers.toUtf8Bytes(`agent:${Date.now()}:${Math.random()}`));
  const endpointId = ethers.keccak256(ethers.toUtf8Bytes(route));

  console.log("agent      :", wallet.address);
  console.log("endpoint   :", route, "( price", price, "HSK )");
  console.log("nonce      :", nonce);

  const tx = await ledger.pay(nonce, endpointId, { value: ethers.parseEther(price) });
  console.log("pay tx     :", tx.hash);
  await tx.wait();
  console.log("confirmed");

  const res = await fetch(`${API}${route}/${ADDR}`, {
    headers: { "X-HSK-PAYMENT": tx.hash },
  });
  const body = await res.text();
  console.log("API status :", res.status);
  console.log("body       :", body.slice(0, 220));

  fs.writeFileSync("last-payment.json", JSON.stringify({ route, tx: tx.hash, status: res.status }));
  console.log("");
  console.log("把这条 tx 传给 replay 脚本，演示重放会被拒：");
  console.log(`  node agent-replay.js ${tx.hash} ${route}`);
})().catch((e) => { console.error("ERR", e.shortMessage || e.message); process.exit(1); });
