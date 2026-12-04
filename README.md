# MicoPay Admin

Internal console for operating the MicoPay cash network: find a user or an operation, understand why an agent cannot operate, and compare MicoPay's records with the on-chain escrow.

> **Status:** Frontend base with synthetic data. The `/api/admin` backend is not built yet.
> **Network:** the MicoPay backend runs on Stellar Mainnet and keeps older Testnet operations; the console shows each network separately.
> **Custody:** the console has no power over user funds and never acts on behalf of a user or agent.

## Who it is for

MicoPay's support and operations staff. It is not a portal for agents or app customers, and it is not a public service.

## Planned scope

1. **Operator access:** individual sign-in with two-step verification, directory search, user records, internal notes, and a history of staff actions.
2. **On-chain state:** each operation shows its MicoPay status next to its contract status, with differences flagged.
3. **Agent readiness:** for each agent, MicoPay requirements and Stellar checks, with a clear verdict and the action the agent must take in their own wallet.

The first version is read-only for accounts and funds, apart from internal notes.

## Custody model

Funds stay in user wallets or in the on-chain escrow. The console will have no function to move, freeze, or redirect them. The contract only pays the parties of a trade and its fee, whoever submits the transaction.

## Relationship to other repositories

- **This repository:** the web application (planned stack: React, TypeScript, and Vite).
- **[MicoPay Protocol](https://github.com/Micopay/micopay-protocol):** the admin API, migrations, and business rules. The console does not create a second user database.

See the [ecosystem map](https://github.com/Micopay/.github/blob/main/docs/ECOSYSTEM.md).

## Plan

Read the [public plan](docs/PLAN.md).

## Setup and tests

Requires Node 22.

```bash
npm install
npm run dev        # http://localhost:5174, synthetic data
npm test
npm run build
```

By default the app runs on synthetic data (`VITE_API_MODE=mock`). To use a local backend, see [docs/API.md](docs/API.md), which is also the contract the backend implements.

## Known limitations

- Only the frontend exists, with synthetic data. Nothing is deployed.
- Sign-in, the `/api/admin` routes, and on-chain reads depend on work in MicoPay Protocol that does not exist yet.

## Security

Do not disclose vulnerabilities in public issues. Report them privately to [eric@micopay.com.mx](mailto:eric@micopay.com.mx).

## Important notice

This repository is an internal tool in development, not a financial service, an investment product, or a promise of availability.
