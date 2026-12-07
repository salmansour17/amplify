variable "supabase_organization_id" {
  description = "The Supabase organisation that owns the staging project: the slug in the dashboard URL, supabase.com/dashboard/org/<id>."
  type        = string
}

variable "cloudflare_account_id" {
  description = "The Cloudflare account for the web app: Account ID on the account's home page."
  type        = string
}

variable "name" {
  description = "Name of the Supabase project and the Cloudflare Pages project. The Pages name becomes <name>.pages.dev, so it must be free on Cloudflare."
  type        = string
  default     = "amplify-staging"
}

variable "fly_api_app" {
  description = "The Fly.io app that runs the API (infra/fly/api.toml). Its address is https://<app>.fly.dev."
  type        = string
  default     = "amplify-staging-api"
}
