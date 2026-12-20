# 96well

Manage lab inventory, book equipment and keep a notebook in one browser workspace. A freezer sample can link to an experiment, a low stock alert can start an order, and a signed report keeps a snapshot of the notebook pages it cites.

[Open 96well](https://96well.xyz/) · [Workflow guide](docs/workflows.md) · [Feature coverage](PARITY.md)

## Try the demo

Choose **Explore the demo workspace** on the sign-in screen. The demo uses fictional inventory and stores changes in your browser. Try selecting a box in **Freezers**, opening a sample and following its lineage.

## Local development

Use Node.js 22 or later. The browser dependencies are checked into `vendor/`.

```sh
node --test
node server.js
```

Open [the local preview](http://127.0.0.1:8000/?demo=1) in demo mode. For accounts and shared labs, configure your own backend first.

| Area | Entry point |
| --- | --- |
| Browser UI | [app.js](app.js), [index.html](index.html), [style.css](style.css) |
| Samples, imports and supplies | [Inventory](src/inventory/) |
| Membership, events and validation | [Workspace](src/workspace/) |
| Scheduling and records | [Equipment](src/equipment/), [Notebook](src/notebook/), [Reports](src/reports/) |
| Shared storage | [Database schema](supabase/schema.sql), [Edge function](supabase/functions/workspace/) |

## Hosting and accounts


The frontend runs on a static host. Accounts use Supabase Auth, and each lab's data is stored in Supabase Postgres. The browser never reads the tables directly: row level security blocks it, and every read and write goes through the `workspace` edge function in `supabase/functions/workspace/`. That function checks the member's role, validates the change with the same rules the app uses ([workspace rules](src/workspace/workspace-rules.js)), records who made it in the activity history, and rejects saves based on an older revision. When that happens, refresh from the account menu or reload the page to see the other member's edits.

To run your own copy:

1. Create a Supabase project and set `SUPABASE_ACCESS_TOKEN` in your local environment. Keep this token out of the repository.
2. Run `node scripts/deploy-supabase.mjs <project-ref> <site-url>`. It creates the tables (`supabase/schema.sql`), deploys the edge function, configures email sign-in, and writes the public URL and publishable key to `config.js`.
3. Host the repository's files on any static host. This repository uses GitHub Pages.

Sign-up doesn't require email confirmation. To require it, rerun the deploy script with `REQUIRE_EMAIL_CONFIRMATION=1` and your mail server in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_SENDER`. New accounts then get a branded confirmation email (`supabase/templates/`), and a lab named at sign-up is created once the address is confirmed. A mail server is required for this, because Supabase's built-in sender only delivers to members of your Supabase team. That built-in sender handles password reset emails, a few per hour.
