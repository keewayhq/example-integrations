class KeewayWebhooksController < ApplicationController
  def create
    # The signature covers the raw body, so use raw_post and not params.
    event = Keeway.verify_webhook(request.raw_post, request.headers["Keeway-Signature"],
                                  ENV.values_at("KEEWAY_WEBHOOK_SECRET", "KEEWAY_WEBHOOK_SECRET_OLD"))
    Order.mark_paid(event.dig("data", "reference")) if event["type"] == "checkout.session.paid"
    render json: { received: true }
  rescue Keeway::BadSignature
    render json: { error: "Bad signature" }, status: :bad_request
  end
end
