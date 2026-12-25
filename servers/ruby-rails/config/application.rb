require_relative "boot"

require "rails"
require "active_model/railtie"
require "active_record/railtie"
require "action_controller/railtie"

Bundler.require(*Rails.groups)

module Shop
  class Application < Rails::Application
    config.load_defaults 8.1
    config.api_only = true
    config.autoload_lib(ignore: [])

    config.x.app_url = ENV.fetch("APP_URL", "http://localhost:4242")
    # The sample page. Yours is a view or your own front end.
    paths["public"] = File.expand_path(ENV.fetch("CLIENT_DIR", "../../clients/html"), Rails.root)
  end
end
