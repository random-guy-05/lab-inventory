# 96well

Track samples, notebook entries, equipment bookings and orders.

[Try the demo](https://96well.xyz/?demo=1) · [Workflows](docs/workflows.md) · [Feature comparison](docs/feature-comparison.md)

The demo uses fictional records stored in your browser. Open a freezer box to trace a sample’s lineage.

## Local development

Use Node.js 22 or later. The browser dependencies are checked into `vendor/`.

```sh
node --test
node server.js
```

[Local demo](http://127.0.0.1:8000/?demo=1)

## Shared labs

Supabase Auth handles sign-in. The [workspace function](supabase/functions/workspace/) checks [permissions](src/workspace/workspace-rules.js) and rejects stale saves. Refresh before retrying. Row-level security blocks direct browser access.

1. Create a Supabase project and set `SUPABASE_ACCESS_TOKEN` in your local environment. Keep this token out of the repository.
2. Run `node scripts/deploy-supabase.mjs <project-ref> <site-url>`. It creates the tables (`supabase/schema.sql`), deploys the edge function, configures email sign-in, and writes the public URL and publishable key to `config.js`.
3. Deploy the frontend to a static host.

Email confirmation is off by default. To enable it, set `REQUIRE_EMAIL_CONFIRMATION=1` and provide `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_SENDER` when deploying. The lab is created after confirmation. See the [email templates](supabase/templates/).
