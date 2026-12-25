Rails.application.routes.draw do
  get "api/products", to: "shop#products"
  post "api/checkout", to: "shop#checkout"
  get "api/orders/:reference", to: "shop#order"
  post "webhooks/keeway", to: "keeway_webhooks#create"
end
