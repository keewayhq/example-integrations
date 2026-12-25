//! Talks to the Keeway API and checks webhooks. Copy it into your project.

use hmac::{Hmac, KeyInit, Mac};
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

#[derive(Clone)]
pub struct Keeway {
    http: reqwest::Client,
    base_url: String,
    secret_key: String,
}

/// Starts a checkout. The amount is text, like "18500.00", never a float.
#[derive(Serialize)]
pub struct SessionParams<'a> {
    pub amount: &'a str,
    pub currency: &'a str,
    pub reference: &'a str,
    pub description: &'a str,
    pub success_url: &'a str,
    pub cancel_url: &'a str,
}

#[derive(Deserialize)]
pub struct Session {
    pub id: String,
    pub client_secret: String,
    pub status: String,
}

impl Keeway {
    pub fn new(secret_key: String, base_url: String) -> Self {
        let http = reqwest::Client::builder().timeout(Duration::from_secs(15)).build().expect("http client");
        Self { http, base_url, secret_key }
    }

    pub async fn create_session(&self, params: &SessionParams<'_>, idempotency_key: &str) -> reqwest::Result<Session> {
        self.http
            .post(format!("{}/v1/checkout/sessions", self.base_url))
            .bearer_auth(&self.secret_key)
            .header("Idempotency-Key", idempotency_key)
            .json(params)
            .send()
            .await?
            .error_for_status()?
            .json()
            .await
    }

    pub async fn retrieve_session(&self, id: &str) -> reqwest::Result<Session> {
        self.http
            .get(format!("{}/v1/checkout/sessions/{id}", self.base_url))
            .bearer_auth(&self.secret_key)
            .send()
            .await?
            .error_for_status()?
            .json()
            .await
    }
}

/// True only if Keeway signed this exact body with one of the secrets.
pub fn is_signed(raw_body: &[u8], header: &str, secrets: &[String]) -> bool {
    let pairs: Vec<_> = header.split(',').filter_map(|part| part.trim().split_once('=')).collect();
    let Some(stamp) = pairs.iter().find(|(name, _)| *name == "t").map(|(_, value)| *value) else { return false };
    let Ok(sent) = stamp.parse::<u64>() else { return false };
    let now = SystemTime::now().duration_since(UNIX_EPOCH).expect("clock").as_secs();
    if now.abs_diff(sent) > 300 {
        return false;
    }
    secrets.iter().filter(|secret| !secret.is_empty()).any(|secret| {
        let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).expect("any key length works");
        mac.update(format!("{stamp}.").as_bytes());
        mac.update(raw_body);
        pairs
            .iter()
            .filter(|(name, _)| *name == "v1")
            .filter_map(|(_, value)| hex::decode(value).ok())
            .any(|signature| mac.clone().verify_slice(&signature).is_ok()) // constant time
    })
}
