# 96well

Track samples from a freezer box to a notebook entry. The same workspace handles supply orders, equipment bookings and signed reports.

[Try the demo](https://96well.xyz/?demo=1) · [Workflows](docs/workflows.md) · [Feature comparison](PARITY.md)

In **Freezers**, open a box and select a sample to see its lineage. The demo stores fictional records in your browser.

## Local development

Use Node.js 22 or later. The browser dependencies are checked into `vendor/`.

```sh
node --test
node server.js
```

Open [the local preview](http://127.0.0.1:8000/?demo=1) in demo mode. For accounts and shared labs, configure your own backend first.

## Shared labs

Supabase Auth handles sign-in. Row-level security blocks direct browser access to Postgres. The [workspace function](supabase/functions/workspace/) checks [member permissions](src/workspace/workspace-rules.js), records edits and rejects stale revisions. If a save fails after someone else edits the lab, refresh before retrying.

1. Create a Supabase project and set `SUPABASE_ACCESS_TOKEN` in your local environment. Keep this token out of the repository.
2. Run `node scripts/deploy-supabase.mjs <project-ref> <site-url>`. It creates the tables (`supabase/schema.sql`), deploys the edge function, configures email sign-in, and writes the public URL and publishable key to `config.js`.
3. Host the repository's files on any static host. This repository uses GitHub Pages.

Email confirmation is off by default. To enable it, set `REQUIRE_EMAIL_CONFIRMATION=1` and provide `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_SENDER` when deploying. The lab is created after confirmation. See the [email templates](supabase/templates/).
