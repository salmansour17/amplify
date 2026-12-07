# Staging: building it from nothing

Staging runs on free plans (ADR 14):

| Part | Where | Built by |
|---|---|---|
| Postgres and sign-in | Supabase, Frankfurt (`eu-central-1`) | Terraform, `infra/terraform/staging` |
| Web app | Cloudflare Pages, `<name>.pages.dev` | Terraform creates the project; `wrangler` uploads the build |
| API and worker | Fly.io, Frankfurt (`fra`), one small machine each | `flyctl` with `infra/fly/api.toml` and `infra/fly/worker.toml` |

Every command below runs in PowerShell from the repository root unless it says otherwise. Secrets go into environment variables or the hosts' secret stores, never into a file in the repo. Once staging exists, CI deploys every merge to main and a preview of the web app for every pull request (section 7, P0-20).

## 1. Accounts and tools (once)

1. **Supabase:** a free account. Note the organisation's slug from the dashboard address, `supabase.com/dashboard/org/<slug>`. Create an access token at `supabase.com/dashboard/account/tokens`.
2. **Cloudflare:** a free account. Note the Account ID on the account's home page. Create an API token (My Profile, API Tokens) with the permission **Cloudflare Pages: Edit**.
3. **Fly.io:** an account on the Free plan. With a card on file it includes $5 of usage each month, which covers these two small machines; without a card there is only a one-time $1 for 7 days. Past the allowance, Fly.io starts billing.
4. **Tools:** Terraform 1.9 or later, and `flyctl` (`fly.io/docs/flyctl/install`). Wrangler, Cloudflare's tool, runs through `npx` and needs no install. Docker is not needed: Fly.io builds the image.

## 2. Supabase project and Pages project (Terraform)

```powershell
Copy-Item infra/terraform/staging/terraform.tfvars.example infra/terraform/staging/terraform.tfvars
```

Fill in `terraform.tfvars` (it stays out of git). Then, in the same PowerShell window:

```powershell
$env:SUPABASE_ACCESS_TOKEN = Read-Host "Supabase access token" -MaskInput
```

```powershell
$env:CLOUDFLARE_API_TOKEN = Read-Host "Cloudflare API token" -MaskInput
```

```powershell
terraform -chdir=infra/terraform/staging init
```

```powershell
terraform -chdir=infra/terraform/staging apply
```

Read the plan before typing `yes`. It creates the Supabase project (a few minutes), its sign-in settings (the web app's address as the site URL, and any page on it as a return address) and the Pages project. The state file it writes, `infra/terraform/staging/terraform.tfstate`, holds the database password: keep it on this computer, out of git and out of chat.

Two settings in the Supabase dashboard, once:

- **Project Settings, JWT Keys:** the current signing key must be an asymmetric one (ECC or RSA), not the legacy shared secret. The API accepts only asymmetric keys (P0-14).
- **Authentication, Providers, Google** (optional): only if staging should offer Google sign-in.

## 3. Database

```powershell
$env:DATABASE_URL = terraform -chdir=infra/terraform/staging output -raw database_url
```

```powershell
npm run db:migrate
```

```powershell
npm run db:check
```

`db:check` must say the database is ready: the connecting role can bypass row-level security for the system paths, switch to `amplify_app` and create the job queue's schema. If it lists a problem, stop here.

## 4. API and worker (Fly.io)

```powershell
fly auth login
```

```powershell
fly apps create amplify-staging-api
```

```powershell
fly apps create amplify-staging-worker
```

App names are global on Fly.io. If one is taken, choose another, put it in `app` in the matching file in `infra/fly`, and for the API also in `fly_api_app` in `terraform.tfvars` (then apply again).

Secrets, read from the Terraform outputs so they never appear on screen:

```powershell
$tf = 'infra/terraform/staging'
```

```powershell
fly secrets set --app amplify-staging-api --stage "DATABASE_URL=$(terraform -chdir=$tf output -raw database_url)" "SUPABASE_URL=$(terraform -chdir=$tf output -raw supabase_url)" "APP_URL=$(terraform -chdir=$tf output -raw web_url)" "APP_PREVIEW_HOST=$(terraform -chdir=$tf output -raw preview_host)"
```

```powershell
fly secrets set --app amplify-staging-worker --stage "DATABASE_URL=$(terraform -chdir=$tf output -raw database_url)"
```

Deploy both, one machine each (Fly.io builds the image from the root `Dockerfile`):

```powershell
fly deploy --config infra/fly/worker.toml --remote-only --ha=false
```

```powershell
fly deploy --config infra/fly/api.toml --remote-only --ha=false
```

The API sleeps when nobody calls it and wakes on the next request, which takes a few seconds. The worker runs all the time.

## 5. Web app (Cloudflare Pages)

The `VITE_` values are built into the bundle, so set them before building:

```powershell
$env:VITE_SUPABASE_URL = terraform -chdir=$tf output -raw supabase_url
```

```powershell
$env:VITE_SUPABASE_PUBLISHABLE_KEY = terraform -chdir=$tf output -raw supabase_publishable_key
```

```powershell
$env:VITE_API_URL = terraform -chdir=$tf output -raw api_url
```

```powershell
npm run build -w @amplify/web
```

```powershell
$env:CLOUDFLARE_ACCOUNT_ID = Read-Host "Cloudflare Account ID"
```

```powershell
npx wrangler pages deploy apps/web/dist --project-name amplify-staging --branch main
```

## 6. Check that it works

1. Open the web address (`terraform -chdir=infra/terraform/staging output -raw web_url`), create an account, confirm the email and sign in. The first page after sign-in calls the API, which creates your user.
2. `fly logs --app amplify-staging-worker` shows `Ran system.ping`: the API sent it when it started, so a job from the API ran in the worker.
3. `fly logs --app amplify-staging-api` shows no errors. Log lines are JSON; each request's lines share a `requestId`, which is also in the `x-request-id` header of every answer.

Invitation emails are not sent on staging yet: no email provider is chosen, and outside development the API does not write them to its log. The answer to an invitation request carries the link, so it can be passed on by hand.

Errors to Sentry (optional, P0-21): create a free Sentry project for Node, then add its DSN to both apps. Without it, errors are only in the logs.

```powershell
$dsn = Read-Host "Sentry DSN" -MaskInput
```

```powershell
fly secrets set --app amplify-staging-api "SENTRY_DSN=$dsn"
```

```powershell
fly secrets set --app amplify-staging-worker "SENTRY_DSN=$dsn"
```

## 7. Deploy from CI (P0-20)

After the first deploy works by hand, let GitHub do the rest. Two workflows:

- **Deploy staging** (`.github/workflows/deploy-staging.yml`): after CI passes on main, it migrates the staging database, deploys the worker and the API, uploads the web app, then waits until the API reports the merged commit and the web app loads.
- **Preview** (`.github/workflows/preview.yml`): for each pull request from this repository, it builds the web app and uploads it to `pr-<number>.<pages host>`, talking to the staging API. The address is in the run's summary. Pull requests from forks get no preview.

Both are skipped until the variable `STAGING_ENABLED` is `true`.

1. **Fly.io deploy token:**

   ```powershell
   fly tokens create org --name github-deploy --expiry 2160h
   ```

   It lasts 90 days; make a new one before then.
2. **GitHub, Settings, Secrets and variables, Actions.** Secrets (Fly.io token from step 1, the Cloudflare API token from section 1, and the database URL):

   ```powershell
   gh secret set FLY_API_TOKEN
   ```

   ```powershell
   gh secret set CLOUDFLARE_API_TOKEN
   ```

   ```powershell
   terraform -chdir=$tf output -raw database_url | gh secret set STAGING_DATABASE_URL
   ```

   Variables (`gh variable set` asks for nothing secret):

   ```powershell
   gh variable set CLOUDFLARE_ACCOUNT_ID --body (Read-Host "Cloudflare Account ID")
   ```

   ```powershell
   gh variable set STAGING_WEB_URL --body (terraform -chdir=$tf output -raw web_url)
   ```

   ```powershell
   gh variable set VITE_API_URL --body (terraform -chdir=$tf output -raw api_url)
   ```

   ```powershell
   gh variable set VITE_SUPABASE_URL --body (terraform -chdir=$tf output -raw supabase_url)
   ```

   ```powershell
   gh variable set VITE_SUPABASE_PUBLISHABLE_KEY --body (terraform -chdir=$tf output -raw supabase_publishable_key)
   ```

   ```powershell
   gh variable set STAGING_ENABLED --body true
   ```

3. Merge a pull request, or rerun the last **CI** run on main, and watch **Deploy staging** finish green.

Things to know:

- Migrations run before the new API starts, so for a minute the old API meets the new schema. Write migrations that the running code survives: add columns and tables first, remove them in a later merge.
- Previews share staging's API and database. A pull request that changes the API or a migration shows up in its preview only after it merges.
- Anyone who can push a branch here can run code in a preview job that holds the Cloudflare token, which can only edit Pages projects. Keep write access to the repository to the team.
- The Pages project name `amplify-staging` is written in both workflows. If `name` in `terraform.tfvars` differs, change it there too.

## Taking it down

```powershell
fly apps destroy amplify-staging-api
```

```powershell
fly apps destroy amplify-staging-worker
```

```powershell
terraform -chdir=infra/terraform/staging destroy
```

All three delete everything in them, the staging database included, and cannot be undone.

## Free plan limits to keep in mind

- A free Supabase project pauses after a week without activity. Restore it from the Supabase dashboard.
- Fly.io's free allowance is $5 of usage a month; two always-on machines of the next size up would go past it.
- The database connection is encrypted, but Node does not verify Supabase's certificate yet. Adding Supabase's certificate authority is a production task.
