// 主网部署：HashKey Chain (177)
// 用法：先把私钥存到 D:\dsh-memory\imports\hsk-deployer\mainnet-key.txt（一行，0x 开头）
// 然后：node D:\dsh-memory\imports\hsk-deployer\deploy-mainnet.js
// 脚本不会打印私钥；只打印地址、余额、交易哈希、合约地址。

const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const DIR = "D:\\dsh-memory\\imports\\hsk-deployer";
const RPC = "https://mainnet.hsk.xyz";
const CHAIN_ID = 177n;

(async () => {
  const keyFile = path.join(DIR, "mainnet-key.txt");
  if (!fs.existsSync(keyFile)) {
    console.log("没有找到 mainnet-key.txt");
    console.log("请把 MetaMask 主网钱包的私钥存到：");
    console.log("  " + keyFile);
    console.log("格式：一行，0x 开头，不要有引号或空格。");
    process.exit(2);
  }

  const pk = fs.readFileSync(keyFile, "utf8").trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(pk)) {
    console.log("私钥格式不对：应为 0x + 64 位十六进制。");
    process.exit(2);
  }

  const abi = JSON.parse(fs.readFileSync(path.join(DIR, "PaymentLedger.abi.json"), "utf8"));
  const bin = fs.readFileSync(path.join(DIR, "PaymentLedger.bin"), "utf8").trim();

  const provider = new ethers.JsonRpcProvider(RPC, undefined, { staticNetwork: true });
  const net = await provider.getNetwork();
  if (net.chainId !== CHAIN_ID) {
    console.log("连到的链不是 HashKey 主网，chainId =", net.chainId.toString());
    process.exit(2);
  }

  const wallet = new ethers.Wallet(pk, provider);
  const bal = await provider.getBalance(wallet.address);
  console.log("链：HashKey Chain 主网 (177)");
  console.log("地址：" + wallet.address);
  console.log("余额：" + ethers.formatEther(bal) + " HSK");

  if (bal === 0n) {
    console.log("");
    console.log("余额是 0，部署需要 gas。请先往这个地址转入少量 HSK（约 5 美元足够）。");
    process.exit(2);
  }

  const factory = new ethers.ContractFactory(abi, "0x" + bin, wallet);
  const fee = await provider.getFeeData();
  console.log("gasPrice：" + (fee.gasPrice ? ethers.formatUnits(fee.gasPrice, "gwei") + " gwei" : "unknown"));
  console.log("部署中…");

  const contract = await factory.deploy(wallet.address); // _payee = 自己
  const tx = contract.deploymentTransaction();
  console.log("交易：" + tx.hash);
  console.log("等待上链…");

  await contract.waitForDeployment();
  const addr = await contract.getAddress();
  const rc = await provider.getTransactionReceipt(tx.hash);

  console.log("");
  console.log("=== 部署成功 ===");
  console.log("CONTRACT_ADDRESS=" + addr);
  console.log("TX=" + tx.hash);
  console.log("GAS_USED=" + (rc ? rc.gasUsed.toString() : "n/a"));
  console.log("EXPLORER=https://explorer.hsk.xyz/address/" + addr);

  fs.writeFileSync(path.join(DIR, "deployed-mainnet.json"), JSON.stringify({
    network: "HashKey Chain (177)",
    address: addr,
    txHash: tx.hash,
    payee: wallet.address,
    gasUsed: rc ? rc.gasUsed.toString() : null,
    deployedAt: new Date().toISOString(),
  }, null, 1));

  console.log("");
  console.log("把这个地址发给 DSH：");
  console.log("  " + addr);
})().catch((e) => {
  console.error("ERR", e.shortMessage || e.message);
  process.exit(1);
});
