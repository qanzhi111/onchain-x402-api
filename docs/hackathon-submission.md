# OnChain Shadow x402 API — HSK Chain Horizon Hackathon submission

**Track:** Agent Payments & A2A Settlement
**Status:** contract deployed on HashKey Chain testnet (133); mainnet deployment in progress
**Repo:** https://github.com/qanzhi111/onchain-x402-api (MIT)
**Live API:** https://api.pixshrinks.com
**Ledger source:** [`contracts/PaymentLedger.sol`](contracts/PaymentLedger.sol)

---

## 1. The problem this solves

An AI agent needs to buy a piece of data — say, whether a token is a rug pull. It has no
account, no API key, no card, and no human to click "buy".

Existing answers to this are all account-based: sign up, get a key, get billed monthly.
That works for humans. For a machine that needs one call at 3am, it is a wall.

This project removes the wall: **the payment is the credential.**

- Agent sends one transaction to a ledger contract on HashKey Chain
- The payment is bound to a specific endpoint, not just an amount
- The API reads the on-chain event and returns the data
- No signup, no key, no invoice

---

## 2. What is actually deployed

| Item | Value |
|---|---|
| Network (testnet) | HashKey Chain, `chainId 133`, RPC `https://testnet.hsk.xyz` |
| Ledger contract | `0x7d4F1d2d386C6982dc3262cB2dF6c1C5d12e642D` |
| Network (mainnet) | HashKey Chain, `chainId 177`, RPC `https://mainnet.hsk.xyz` |
| Mainnet contract | deployed on 12-02, address in `deployed-mainnet.json` |
| Status endpoint | `https://api.pixshrinks.com/api/hsk/status` |

The API also accepts USDC on Base through x402 v2 (both payment rails run side by side;
HSK is selected by sending the `X-HSK-PAYMENT` header).

---

## 3. The settlement flow

```
agent                ledger contract (HSK Chain)          API
  |                            |                            |
  |-- pay(nonce, endpointId) ->|                            |
  |     (HSK value attached)   |                            |
  |                            |-- Paid event ------------->|
  |                            |                            |
  |-- GET /api/security/token/:address --------------------->|
  |    header: X-HSK-PAYMENT: <txHash>                      |
  |                            |<---- read event -----------|
  |                            |                            |
  |<=================== 200 + data =========================|
```

### Four checks on every request

1. **Contract** — the `Paid` event must come from the configured ledger address
2. **Endpoint binding** — `endpointId = keccak256(route)`, so a payment for
   `/api/security/token` cannot retrieve `/api/crypto/market`
3. **Amount** — must cover the endpoint's price (converted with `HSK_USD_RATE`)
4. **Replay** — one transaction buys exactly one call

All four were exercised on testnet:

| Scenario | Result |
|---|---|
| Correct payment | `200` + real data |
| Underpaid (0.001 vs 0.05 HSK) | `402 underpaid` |
| Same transaction replayed | `402 tx_already_used` |
| Same payment, different endpoint | `402 endpoint_mismatch` |

---

## 4. What the agent can buy

| Endpoint | Price (USD list) | Live |
|---|---|---|
| `GET /api/crypto/price/:symbol` | $0.01 | yes |
| `GET /api/crypto/market` | $0.02 | yes |
| `GET /api/crypto/address/:address` | $0.05 | yes |
| `GET /api/security/token/:address` | $0.05 | yes |
| `GET /api/security/contract/:address` | — | coming soon, not charged |
| `GET /api/investigate/:address` | — | coming soon, not charged |
| `GET /api/free/token-safety/:address` | free | yes |

The data is not purchased from a reseller. It comes from an investigation practice with
**61 published case files** and **64 days of GitHub leak scanning**, plus public chain
sources. The token-risk endpoint is the one a trading agent would call before swapping.

---

## 5. Why this is a settlement primitive, not a product demo

Three properties make it reusable by any other agent, not just agents that buy our data:

1. **Endpoint-scoped payment.** A payment carries the hash of the route it buys. That
   binding is what makes per-call pricing enforceable without accounts.
2. **No intermediary in the loop.** No processor, no chargeback, no invoice. Settlement is
   the transaction.
3. **Auditable by construction.** Every payment is an event on a public chain; the API's
   authorisation decision is reproducible by anyone who reads the same chain.

Any x402-style service could adopt this ledger pattern with one contract and one header.

---

## 6. Known limits (stated plainly)

- The contract has **not been audited**. It is a hackathon deployment.
- USD prices are converted to HSK using `HSK_USD_RATE`; it is **not** a stablecoin peg,
  and the conversion is a configured assumption, not an oracle.
- Replay protection is in-process on a single API instance. A multi-instance deployment
  would need shared state (Redis or an on-chain check).
- No user data is stored; the service holds no keys belonging to anyone else.

---

## 7. What was built for this submission

| Component | Where |
|---|---|
| Ledger contract | `contracts/PaymentLedger.sol` |
| Server-side verification | `lib/hsk.js` |
| Status route | `GET /api/hsk/status` |
| Mainnet deploy script | `scripts/deploy-mainnet.js` |
| Agent demo | `scripts/agent-demo.js` |
| Replay demo | `scripts/agent-replay.js` |
| Demo script (3 min) | `docs/demo-script.md` |

---

*Findings and figures on this project are observations from public chain data and
published reports. Nothing here is an accusation against any party, and nothing here is
financial advice.*
