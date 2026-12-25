# frozen_string_literal: true

require "json"
require "securerandom"
require "sinatra"
require_relative "keeway"

PORT = ENV.fetch("PORT", "4242")
APP_URL = ENV.fetch("APP_URL", "http://localhost:#{PORT}")

# Prices live on the server. Amounts are text, never floats.
PRODUCTS = [
  { id: "tote", name: "Ankara tote bag", amount: "18500.00", currency: "NGN" },
  { id: "mug", name: "Enamel mug", amount: "12.50", currency: "USD" }
].freeze

# Use your database here.
ORDERS = {}

set :port, PORT
set :public_folder, File.expand_path(ENV.fetch("CLIENT_DIR", "../../clients/html"), __dir__)
set :show_exceptions, false

helpers do
  def answer(status, body)
    content_type :json
    halt status, JSON.generate(body)
  end

  def mark_paid(order)
    return if order[:status] == "paid" # webhooks can repeat

    order[:status] = "paid"
    puts "Order #{order[:reference]} is paid. Ship it."
  end
end

error Keeway::Error do
  warn "Keeway: #{env['sinatra.error'].message}"
  answer 502, { error: "Could not reach Keeway. Try again." }
end

get("/") { send_file File.join(settings.public_folder, "index.html") }

get("/api/products") { answer 200, { publishableKey: ENV.fetch("KEEWAY_PUBLISHABLE_KEY"), products: PRODUCTS } }

post "/api/checkout" do
  product_id = JSON.parse(request.body.read)["productId"]
  product = PRODUCTS.find { |p| p[:id] == product_id }
  answer 404, { error: "Unknown product" } unless product

  reference = "ORD-#{SecureRandom.hex(6)}"
  session = Keeway.create_session(
    {
      amount: product[:amount],
      currency: product[:currency],
      reference: reference,
      description: product[:name],
      success_url: "#{APP_URL}/?order=#{reference}",
      cancel_url: APP_URL
    },
    idempotency_key: reference
  )
  ORDERS[reference] = { reference: reference, session_id: session["id"], status: "pending" }
  answer 201, { clientSecret: session["client_secret"], reference: reference }
end

get "/api/orders/:reference" do
  order = ORDERS[params[:reference]]
  answer 404, { error: "Unknown order" } unless order
  # The webhook may still be on its way, so ask Keeway.
  mark_paid(order) if order[:status] != "paid" && Keeway.retrieve_session(order[:session_id])["status"] == "paid"
  answer 200, { reference: order[:reference], status: order[:status] }
end

post "/webhooks/keeway" do
  begin
    # The signature covers the raw body, so check it before reading the JSON.
    event = Keeway.verify_webhook(request.body.read, request.env["HTTP_KEEWAY_SIGNATURE"],
                                  ENV.values_at("KEEWAY_WEBHOOK_SECRET", "KEEWAY_WEBHOOK_SECRET_OLD"))
  rescue Keeway::BadSignature
    answer 400, { error: "Bad signature" }
  end
  if event["type"] == "checkout.session.paid"
    order = ORDERS[event.dig("data", "reference")]
    mark_paid(order) if order
  end
  answer 200, { received: true }
end
