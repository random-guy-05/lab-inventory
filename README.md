# Lab inventory

A recreation of Genemod's publicly demonstrated inventory workflows. Shared mode uses SQLite and starts with fictional inventory.

## Run the shared workspace

With Node.js 24 or later, run `node server.js` from this directory. On first run your browser opens the **Create your workspace** page, where you name the workspace and choose the owner's username and password. The owner can rename the workspace later from **Workspace account**. If the browser doesn't open, click the setup link the server prints. That link works only on the first run and expires when setup completes. Set `LAB_INVENTORY_OPEN=0` to stop the browser from opening. After setup, members sign in at http://127.0.0.1:8000/sign-in. Open **Workspace account** at the bottom of the left rail to add editors or viewers, refresh the inventory, or manage backups.

The server binds to loopback. To let lab members connect from other machines, route it through a private HTTPS reverse proxy that preserves the browser's host header and run with `LAB_INVENTORY_SECURE_COOKIE=1`. Set `LAB_INVENTORY_PORT` to change the port and `LAB_INVENTORY_DIR` to choose a data directory. By default, the database lives under `~/.lab-inventory/` in a directory specific to this checkout.

Editors and the owner can update inventory. Viewers can browse and export CSV. The server records the signed-in username on inventory changes and rejects saves based on an older revision. Refresh from the account menu or reload the page to see another member's edits. The owner can download or restore inventory snapshots. Restore replaces inventory data and adds an activity event, with existing account and activity records preserved. A backup file contains the activity history at the time it was downloaded.

Choose **Explore the demo** on the sign-in page to try fictional inventory in your browser. You can also run `python3 -m http.server 8000 --bind 127.0.0.1` instead. That mode keeps its own copy in browser storage. Stop one server before starting the other on the same port.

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

The local workspace accounts and roles, backup format, and notification rules are implementation choices. Native Genemod export compatibility and exact behavior of signed-in screens are unverified. Core's billing is a usage and charge export. Genemod's external booking portal, automatic fees, and payment processing are outside the current implementation. Workspace snapshots are limited to 16 MB and individual attachments to 512 KB.

Visual references are the public [Virtual Freezers](https://genemod.net/products/virtual-freezers), [Consumables](https://genemod.net/products/lab-consumables), [Orders](https://genemod.net/products/orders), [Alerts](https://genemod.net/products/alerts), [Experiments](https://genemod.net/products/experiments), [Equipment](https://genemod.net/products/equipments), and [Reports](https://genemod.net/products/reports) demos. All illustrations are original vector artwork in `illustrations.js`.

Run the workspace and equipment tests with `node --test`.
