# Credit Management System Refactoring Plan

This plan aims to resolve critical vulnerabilities identified in the security audit, including race conditions, negative balance exploits, and lack of transaction integrity. We will transition from a "pooled" credit system to a "ledger-backed" system with separate tracking for free and purchased credits.

## User Review Required

> [!IMPORTANT]
> **Schema Migration**: This plan introduces breaking changes to the `User` model's `credits` structure. Existing user data will need to be migrated to the new `freeBalance`/`purchasedBalance` format.
> **Performance**: Using MongoDB sessions (transactions) adds a small overhead but is necessary for FinTech-level consistency.

## Proposed Changes

---

### 1. Data Layer & Schema

#### [MODIFY] [User.js](file:///\\wsl.localhost\Ubuntu\home\afshan\prospct\server\models\User.js)
- Update `credits` sub-schema to separate `freeBalance` and `purchasedBalance`.
- Add `min: 0` validators and integer validation.

#### [NEW] [CreditLedger.js](file:///\\wsl.localhost\Ubuntu\home\afshan\prospct\server\models\CreditLedger.js)
- Create an append-only collection to track every credit change with a reference to the source (e.g., API call, Payment ID).

---

### 2. Controller & Logic Refactoring

#### [MODIFY] [creditController.js](file:///\\wsl.localhost\Ubuntu\home\afshan\prospct\server\controllers\creditController.js)
- Implement atomic `$inc` updates with `$gte` checks in `findOneAndUpdate`.
- Add strict validation for `quantity` (must be positive integer).
- Integrate with the new `CreditLedger` to record deductions.

#### [MODIFY] [userService.js](file:///\\wsl.localhost\Ubuntu\home\afshan\prospct\server\services\userService.js)
- Update `upgradeUserCredits` to use atomic increments and record ledger entries.
- Ensure logic correctly targets `purchasedBalance` for paid upgrades.

#### [MODIFY] [transactionService.js](file:///\\wsl.localhost\Ubuntu\home\afshan\prospct\server\services\transactionService.js)
- Wrap `applyTransactionBenefits` in a MongoDB session to ensure ACID compliance across User, Subscription, and Ledger updates.

---

### 3. Maintenance & Maintenance

#### [MODIFY] [addCredits.js](file:///\\wsl.localhost\Ubuntu\home\afshan\prospct\server\utils\addCredits.js)
- Update the reset logic to only target `freeBalance`, leaving `purchasedBalance` untouched.

## Open Questions

- **Migration Strategy**: Should I provide a one-time migration script to convert existing `current` balances into `purchasedBalance` (to be safe) or `freeBalance`?
- **Fractional Credits**: Are you planning to support fractional credits (e.g., 0.5) in the future? If so, we should use `Decimal128` now.

## Verification Plan

### Automated Tests
- **Race Condition Test**: Script sending 10 concurrent deduction requests to verify only authorised amounts are deducted.
- **Negative Value Test**: Attempting to pass `quantity: -50` to `/deduct` endpoint.
- **Overdraft Test**: Attempting to deduct more credits than available.

### Manual Verification
- Verify credit balance in UI after a simulated purchase.
- Check `CreditLedger` entries for accuracy after several actions.
