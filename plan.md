# Implementation Plan - FastSpring Integration Fix

This plan addresses the "400 empty-session" error and `totalValue: 0` issues in the FastSpring integration by optimizing the Store Builder Library (SBL) implementation for a React environment.

## User Review Required

> [!IMPORTANT]
> I am moving the FastSpring SBL script injection from the React hook (`FastSpring.js`) to the static `index.html`. This ensures the library is initialized immediately and allows `data-continuous="true"` to function correctly across React re-renders.

## Proposed Changes

### [Component] Frontend Integration

#### [MODIFY] [index.html](file:///wsl.localhost/Ubuntu/home/afshan/prospct/client/index.html)
- Add the FastSpring SBL script tag to the `<head>`.
- Set `data-continuous="true"` to prevent session loss.
- Set global callbacks (`data-data-callback`, `data-error-callback`, etc.) to match the window functions.

#### [MODIFY] [FastSpring.js](file:///wsl.localhost/Ubuntu/home/afshan/prospct/client/src/payment/gateway/FastSpring.js)
- Remove the `useEffect` logic that dynamically injects the script.
- Keep the global callback definitions (`window.dataCallback`, etc.) to handle SBL events.
- Refactor `pushToFastSpring` to use an **atomic push**. Instead of calling `.secure()` and `.push()` separately, we will pass the `secure` object directly into the `push` payload.
- Include `checkout: true` in the push payload to launch the modal as soon as the session is synced.
- Include `reset: true` to clear any "ghost" items from previous failed attempts.

## Verification Plan

### Manual Verification
1.  **Initial Load**: Check browser console for "[FastSpring] SBL script loaded" (if logs kept) or verify `window.fastspring` exists.
2.  **Checkout Click**:
    - Verify `secure-payload` request succeeds.
    - Verify `fastspring.builder.push` is called with the unified object.
    - Verify the FastSpring modal opens without a 400 error.
3.  **Total Value Check**: Monitor `dataCallback` logs to ensure `totalValue` reflects the products pushed.
