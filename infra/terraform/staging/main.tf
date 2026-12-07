# Staging (P0-19, ADR 14): a Supabase project for the database and sign-in, and a Cloudflare
# Pages project for the web app. The API and the worker run on Fly.io from infra/fly, whose
# Terraform provider is archived; docs/STAGING.md is the whole runbook.
#
# Credentials come from the environment, never from files in the repo:
#   SUPABASE_ACCESS_TOKEN (supabase.com/dashboard/account/tokens)
#   CLOUDFLARE_API_TOKEN  (Cloudflare dashboard, My Profile, API Tokens: Cloudflare Pages Edit)

provider "supabase" {}

provider "cloudflare" {}

locals {
  web_url = "https://${cloudflare_pages_project.web.subdomain}"
  api_url = "https://${var.fly_api_app}.fly.dev"
}

# The database password is made here and kept only in the Terraform state, which is why the
# state never goes in the repo.
resource "random_password" "database" {
  length  = 32
  special = false
}

resource "supabase_project" "staging" {
  organization_id   = var.supabase_organization_id
  name              = var.name
  database_password = random_password.database.result
  # Frankfurt, close to Amman and Cairo (docs/ARCHITECTURE.md section 10).
  region = "eu-central-1"

  lifecycle {
    ignore_changes = [database_password]
  }
}

# Sign-in sends people back to the web app, to any page on it (so invitation links survive
# sign-in), or to a pull request preview of it (P0-20), and email sign-ups confirm their address
# first.
resource "supabase_settings" "staging" {
  project_ref = supabase_project.staging.id

  auth = jsonencode({
    site_url               = local.web_url
    uri_allow_list         = "${local.web_url}/**,https://*.${cloudflare_pages_project.web.subdomain}/**"
    mailer_autoconfirm     = false
    external_email_enabled = true
  })
}

data "supabase_apikeys" "staging" {
  project_ref = supabase_project.staging.id
}

data "supabase_pooler" "staging" {
  project_ref = supabase_project.staging.id
}

# The web app is uploaded as built files (wrangler pages deploy), not built by Cloudflare, so
# the VITE_ values are set when it is built, from the outputs below.
resource "cloudflare_pages_project" "web" {
  account_id        = var.cloudflare_account_id
  name              = var.name
  production_branch = "main"
}
