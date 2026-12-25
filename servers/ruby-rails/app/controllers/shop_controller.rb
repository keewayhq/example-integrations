class ShopController < ApplicationController
  # Prices live on the server. Amounts are text, never floats.
  PRODUCTS = [
    { id: "tote", name: "Ankara tote bag", amount: "18500.00", currency: "NGN" },
    { id: "mug", name: "Enamel mug", amount: "12.50", currency: "USD" }
  ].freeze

  rescue_from Keeway::Error do |error|
    logger.error("Keeway: #{error.message}")
    render json: { error: "Could not reach Keeway. Try again." }, status: :bad_gateway
  end

  def products
    render json: { publishableKey: ENV.fetch("KEEWAY_PUBLISHABLE_KEY"), products: PRODUCTS }
  end

  def checkout
    product = PRODUCTS.find { |p| p[:id] == params[:productId] }
    return render(json: { error: "Unknown product" }, status: :not_found) unless product

    reference = "ORD-#{SecureRandom.hex(6)}"
    app_url = Rails.configuration.x.app_url
    session = Keeway.create_session(
      {
        amount: product[:amount],
        currency: product[:currency],
        reference: reference,
        description: product[:name],
        success_url: "#{app_url}/?order=#{reference}",
        cancel_url: app_url
      },
      idempotency_key: reference
    )
    Order.create!(reference: reference, session_id: session["id"])
    render json: { clientSecret: session["client_secret"], reference: reference }, status: :created
  end

  def order
    order = Order.find_by(reference: params[:reference])
    return render(json: { error: "Unknown order" }, status: :not_found) unless order

    # The webhook may still be on its way, so ask Keeway.
    if order.status != "paid" && Keeway.retrieve_session(order.session_id)["status"] == "paid"
      Order.mark_paid(order.reference)
      order.reload
    end
    render json: { reference: order.reference, status: order.status }
  end
end
