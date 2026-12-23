# Using 96well

[Open 96well](https://96well.xyz/) · [Try the demo](https://96well.xyz/?demo=1)

## Accounts and labs

The creator owns the lab. Use the account menu to switch labs or select **Invite people**. Anyone with the link can join at the assigned role for seven days unless the owner revokes it.

- Owners manage roles, members, the lab name and backups.
- Editors change inventory. Viewers can browse and export.

Use **Forgot password?** to request a reset link. Theme preferences stay in your browser.

## Freezers and stock

Shift-click to select a rectangle. Command-click or Control-click toggles individual slots. Clear the selection before importing or changing the grid. **Inventory → Repository** restores archived items to their original slot or an empty slot you choose.

Use **Stock tracker** to adjust quantities, set thresholds or reorder. Receiving a linked order updates the count. The bell shows low stock, expirations within 30 days and recent activity. Follow individual records or mute alert categories.

## Imports

| Destination | Required columns |
|---|---|
| Freezer inventory | `freezer,shelf,rack,box,position,name` |
| Current box | `position,name` |
| Consumables | `name,quantity` |

Use CSV or the first sheet of an XLSX file. Enter expiration dates as `YYYY-MM-DD`. Map unfamiliar headers in the preview. A conflict rejects the entire import. Global freezer imports create missing containers. Owners define fields under **Inventory → Item types**. CSV exports prefix formulas with an apostrophe.

## Notebook and reports

The notebook autosaves after you pause. **Save** creates a revision immediately. Use **Compare with current** in version history or recover documents from **Deleted**. Insert a published protocol to save a copy linked to that revision.

A report holds up to 20 saved documents. Reorder and rename sections before finalizing. Download attachments separately, save HTML or print to PDF. Workspace snapshots are limited to 16 MB and each attachment to 512 KB.

## Equipment

Use **Core** for training approvals, recurring bookings and waitlists. Check in and out to record usage for the charge CSV. Payment processing is external.

See [Genemod references and differences](feature-comparison.md). The [Experiments demo](https://genemod.net/products/experiments) also informed the notebook design. The original vector illustrations are in `illustrations.js`.

## Deployment

Run `node server.js` with Node 22+ for a local preview. For shared labs, set `SUPABASE_ACCESS_TOKEN` locally and run `node scripts/deploy-supabase.mjs <project-ref> <site-url>` before deploying the static frontend. Email confirmation defaults to off. To enable it, supply `REQUIRE_EMAIL_CONFIRMATION=1` and the SMTP settings in the [deployment script](../scripts/deploy-supabase.mjs).
