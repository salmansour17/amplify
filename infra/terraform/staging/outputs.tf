output "web_url" {
  description = "The web app. Set as APP_URL on the API."
  value       = local.web_url
}

output "preview_host" {
  description = "Pull request previews are subdomains of this host. Set as APP_PREVIEW_HOST on the API."
  value       = cloudflare_pages_project.web.subdomain
}

output "api_url" {
  description = "The API on Fly.io. Set as VITE_API_URL when building the web app."
  value       = local.api_url
}

output "supabase_url" {
  description = "Set as SUPABASE_URL on the API and VITE_SUPABASE_URL when building the web app."
  value       = "https://${supabase_project.staging.id}.supabase.co"
}

output "supabase_publishable_key" {
  description = "Set as VITE_SUPABASE_PUBLISHABLE_KEY when building the web app. Public by design."
  value       = data.supabase_apikeys.staging.publishable_key
  sensitive   = true
}

output "database_url" {
  description = "Session pooler connection (IPv4, keeps sessions for the queue). Set as DATABASE_URL on the API and the worker, and use it to migrate."
  # Encrypted (libpq's sslmode=require): Node does not trust Supabase's certificate authority by
  # default, so the certificate is not verified yet. Adding Supabase's CA is a production task.
  value = "${replace(
    try(
      data.supabase_pooler.staging.url["session"],
      "postgresql://postgres:[YOUR-PASSWORD]@db.${supabase_project.staging.id}.supabase.co:5432/postgres",
    ),
    "[YOUR-PASSWORD]",
    random_password.database.result,
  )}?uselibpqcompat=true&sslmode=require"
  sensitive = true
}
