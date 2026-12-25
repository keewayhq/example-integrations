Rails.application.configure do
  config.enable_reloading = true
  config.eager_load = false
  config.consider_all_requests_local = true
  config.logger = ActiveSupport::Logger.new($stdout)
  # Lets a tunnel (ngrok, cloudflared) bring webhooks to your machine.
  config.hosts.clear
end
