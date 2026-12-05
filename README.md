# Lab Inventory

Freezer maps, consumables, orders, notebooks, equipment booking, and reports for a whole lab, in the browser. A recreation of Genemod's publicly demonstrated inventory workflows.

**Open it:** https://random-guy-05.github.io/lab-inventory/

## Accounts and labs

Create an account with your name, email, and password, and name your lab. That's the whole setup, and you become the lab's owner. A new lab starts empty. Choose **Explore the demo workspace** on the sign-in page to try fictional inventory instead. The demo keeps its own copy in your browser.

To add people, open the account menu at the bottom of the left rail, choose **Invite people**, and send the link. Anyone who opens it within 7 days can create an account, or sign in, and join as an editor or a viewer. Owners can change a member's role, remove members, revoke invite links, rename the lab, and download or restore inventory backups. Editors can change inventory. Viewers can browse and export. Anyone can belong to several labs and switch between them from the account menu. **Forgot password?** on the sign-in page emails a reset link.

## How it works

The app is a static site, so there's no server to run. Accounts use Supabase Auth, and each lab's data is stored in Supabase Postgres. The browser never reads the tables directly: row level security blocks it, and every read and write goes through the `workspace` edge function in `supabase/functions/workspace/`. That function checks the member's role, validates the change with the same rules the app uses (`workspace-rules.js`), records who made it in the activity history, and rejects saves based on an older revision. When that happens, refresh from the account menu or reload the page to see the other member's edits.

To run your own copy:

1. Create a Supabase project and a personal access token.
2. Run `SUPABASE_ACCESS_TOKEN=sbp_… node scripts/deploy-supabase.mjs <project-ref> <site-url>`. It creates the tables (`supabase/schema.sql`), deploys the edge function, configures email sign-in, and writes the public URL and publishable key to `config.js`.
3. Host the repository's files on any static host. This repository uses GitHub Pages.

To preview locally, run `node server.js` and open http://127.0.0.1:8000. Run the tests with `node --test`.

Sign-up doesn't require email confirmation. To require it, rerun the deploy script with `REQUIRE_EMAIL_CONFIRMATION=1` and your mail server in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_SENDER`. New accounts then get a branded confirmation email (`supabase/templates/`), and a lab named at sign-up is created once the address is confirmed. A mail server is required for this, because Supabase's built-in sender only delivers to members of your Supabase team. That built-in sender handles password reset emails, a few per hour.

## Appearance

The theme button in the header switches between system, light, and dark. The choice is saved in your browser.

## Inventory and notebook workflows

- **Freezers** supports customizable grids, box and item details, search, activity, metadata, lineage links between existing records, attachments, and printable Code 39 labels. Shift-click selects a rectangle. Command-click or Control-click toggles individual positions. Clear the selection to access restore, import, and customization. Archived items are listed under **Inventory → Repository**, where each one can be restored to its former position or, if that position is taken, to the first open one.
- **Consumables** organizes rooms into spaces, storage units, and categories. Items have quantities, units, and low-stock thresholds.
- **Orders** tracks requests through approval, ordering, receipt, and archive. Receiving a linked order updates that consumable's quantity.
- **Notebook** supports nested folders, formatted documents, comments and replies, saved versions, metadata, attachments, and links to freezer samples or consumables. The notebook saves after you pause typing. You can also use **Save** to create a revision immediately. Documents moved to **Deleted** can be restored.
- **Core** provides an equipment catalog, individual units, day and week schedules, one-time and recurring reservations, training and booking approvals, a waitlist for occupied slots, check-in and check-out, and a charge CSV based on actual time recorded.
- **Reports** assembles up to 20 saved notebook documents, supports reordering and renaming sections, and saves a report snapshot with downloadable attachments, sequential member sign-offs, HTML export, and browser print to PDF.
- **Stock tracker** shows each tracked item's quantity against its threshold. Expand a row to adjust consumable counts with − and +, open a freezer record in its box, or reorder a low item with a prefilled request. It supports per-item thresholds across a workspace or within a freezer box or consumable category. The header bell lists current stock alerts, expirations within 30 days, and recent activity. Members can mute categories and follow boxes, samples, and notebook documents.

Freezer and consumable imports accept CSV or XLSX. Excel imports use the first worksheet. Global freezer import requires `freezer,shelf,rack,box,position,name` and creates missing containers. The box toolbar accepts `position,name` and optional item fields. Exports include box dimensions and its axis convention, along with reference, catalog, lot, source, and custom field values. Owners can create typed item definitions from **Inventory → Item types**. Consumable import requires `name,quantity`, and supports lot and expiration in `YYYY-MM-DD` format. Files with unfamiliar headers open a mapping form that previews the first records. Conflicts reject the whole import. CSV exports prefix spreadsheet formula values with an apostrophe.

Use **Protocols** in the notebook sidebar to draft and publish reusable templates. Insert a published revision from a document's toolbar to store a copy and a link to that version. In notebook version history, **Compare with current** displays both saved versions side by side.

See [public Genemod coverage](PARITY.md) for the behavior verified from public references and the remaining gaps.

The accounts and roles, invite links, backup format, and notification rules are implementation choices. Native Genemod export compatibility and exact behavior of signed-in screens are unverified. Core's billing is a usage and charge export. Genemod's external booking portal, automatic fees, and payment processing are outside the current implementation. Workspace snapshots are limited to 16 MB and individual attachments to 512 KB.

Visual references are the public [Virtual Freezers](https://genemod.net/products/virtual-freezers), [Consumables](https://genemod.net/products/lab-consumables), [Orders](https://genemod.net/products/orders), [Alerts](https://genemod.net/products/alerts), [Experiments](https://genemod.net/products/experiments), [Equipment](https://genemod.net/products/equipments), and [Reports](https://genemod.net/products/reports) demos. All illustrations are original vector artwork in `illustrations.js`.

