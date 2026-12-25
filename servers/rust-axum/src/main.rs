mod keeway;

use axum::{
    Json, Router,
    body::Bytes,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
};
use keeway::{Keeway, SessionParams};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    collections::HashMap,
    env,
    sync::{Arc, Mutex},
};
use tower_http::services::ServeDir;

#[derive(Serialize)]
struct Product {
    id: &'static str,
    name: &'static str,
    amount: &'static str,
    currency: &'static str,
}

// Prices live on the server. Amounts are text, never floats.
const PRODUCTS: [Product; 2] = [
    Product { id: "tote", name: "Ankara tote bag", amount: "18500.00", currency: "NGN" },
    Product { id: "mug", name: "Enamel mug", amount: "12.50", currency: "USD" },
];

#[derive(Clone)]
struct Order {
    session_id: String,
    paid: bool,
}

struct Shop {
    keeway: Keeway,
    publishable_key: String,
    app_url: String,
    webhook_secrets: Vec<String>,
    orders: Mutex<HashMap<String, Order>>, // use your database here
}

impl Shop {
    fn mark_paid(&self, reference: &str) {
        if let Some(order) = self.orders.lock().unwrap().get_mut(reference)
            && !order.paid // webhooks can repeat
        {
            order.paid = true;
            println!("Order {reference} is paid. Ship it.");
        }
    }
}

fn fail(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({ "error": message }))).into_response()
}

struct KeewayFailed(reqwest::Error);

impl From<reqwest::Error> for KeewayFailed {
    fn from(err: reqwest::Error) -> Self {
        Self(err)
    }
}

impl IntoResponse for KeewayFailed {
    fn into_response(self) -> Response {
        eprintln!("Keeway: {}", self.0);
        fail(StatusCode::BAD_GATEWAY, "Could not reach Keeway. Try again.")
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CheckoutRequest {
    product_id: String,
}

async fn products(State(shop): State<Arc<Shop>>) -> Json<Value> {
    Json(json!({ "publishableKey": shop.publishable_key, "products": PRODUCTS }))
}

async fn checkout(State(shop): State<Arc<Shop>>, Json(body): Json<CheckoutRequest>) -> Result<Response, KeewayFailed> {
    let Some(product) = PRODUCTS.iter().find(|p| p.id == body.product_id) else {
        return Ok(fail(StatusCode::NOT_FOUND, "Unknown product"));
    };
    let reference = format!("ORD-{}", &uuid::Uuid::new_v4().to_string()[24..]);
    let params = SessionParams {
        amount: product.amount,
        currency: product.currency,
        reference: &reference,
        description: product.name,
        success_url: &format!("{}/?order={reference}", shop.app_url),
        cancel_url: &shop.app_url,
    };
    let session = shop.keeway.create_session(&params, &reference).await?;
    let order = Order { session_id: session.id, paid: false };
    shop.orders.lock().unwrap().insert(reference.clone(), order);
    Ok((StatusCode::CREATED, Json(json!({ "clientSecret": session.client_secret, "reference": reference }))).into_response())
}

async fn order_status(State(shop): State<Arc<Shop>>, Path(reference): Path<String>) -> Result<Response, KeewayFailed> {
    let Some(mut order) = shop.orders.lock().unwrap().get(&reference).cloned() else {
        return Ok(fail(StatusCode::NOT_FOUND, "Unknown order"));
    };
    // The webhook may still be on its way, so ask Keeway.
    if !order.paid && shop.keeway.retrieve_session(&order.session_id).await?.status == "paid" {
        shop.mark_paid(&reference);
        order.paid = true;
    }
    let status = if order.paid { "paid" } else { "pending" };
    Ok(Json(json!({ "reference": reference, "status": status })).into_response())
}

// The signature covers the raw body, so take the bytes and not Json here.
async fn webhook(State(shop): State<Arc<Shop>>, headers: HeaderMap, raw: Bytes) -> Response {
    let header = headers.get("Keeway-Signature").and_then(|v| v.to_str().ok()).unwrap_or("");
    if !keeway::is_signed(&raw, header, &shop.webhook_secrets) {
        return fail(StatusCode::BAD_REQUEST, "Bad signature");
    }
    let Ok(event) = serde_json::from_slice::<Value>(&raw) else {
        return fail(StatusCode::BAD_REQUEST, "Bad event");
    };
    if event["type"] == "checkout.session.paid" {
        shop.mark_paid(event["data"]["reference"].as_str().unwrap_or(""));
    }
    Json(json!({ "received": true })).into_response()
}

fn setting(name: &str, fallback: &str) -> String {
    env::var(name).unwrap_or_else(|_| fallback.to_string())
}

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let port = setting("PORT", "4242");
    let app_url = setting("APP_URL", &format!("http://localhost:{port}"));
    let shop = Arc::new(Shop {
        keeway: Keeway::new(
            env::var("KEEWAY_SECRET_KEY").expect("set KEEWAY_SECRET_KEY"),
            setting("KEEWAY_API_URL", "https://api.keeway.io"),
        ),
        publishable_key: env::var("KEEWAY_PUBLISHABLE_KEY").expect("set KEEWAY_PUBLISHABLE_KEY"),
        app_url: app_url.clone(),
        webhook_secrets: vec![setting("KEEWAY_WEBHOOK_SECRET", ""), setting("KEEWAY_WEBHOOK_SECRET_OLD", "")],
        orders: Mutex::default(),
    });

    let app = Router::new()
        .route("/api/products", get(products))
        .route("/api/checkout", post(checkout))
        .route("/api/orders/{reference}", get(order_status))
        .route("/webhooks/keeway", post(webhook))
        .fallback_service(ServeDir::new(setting("CLIENT_DIR", "../../clients/html")))
        .with_state(shop);

    println!("Open {app_url}");
    axum::serve(tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await?, app).await
}
