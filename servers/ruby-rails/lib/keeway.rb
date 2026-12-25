# frozen_string_literal: true

require "erb"
require "json"
require "net/http"
require "openssl"

# Talks to the Keeway API and checks webhooks. Copy it into your project.
module Keeway
  class Error < StandardError; end
  class BadSignature < StandardError; end

  module_function

  # Amounts are text, like "18500.00". Never a float.
  def create_session(params, idempotency_key:)
    request(Net::HTTP::Post, "/v1/checkout/sessions", params, "Idempotency-Key" => idempotency_key)
  end

  def retrieve_session(id)
    request(Net::HTTP::Get, "/v1/checkout/sessions/#{ERB::Util.url_encode(id)}")
  end

  # Raises BadSignature unless Keeway signed this exact body with one of the secrets.
  def verify_webhook(raw_body, header, secrets, tolerance: 300)
    pairs = header.to_s.split(",").map { |part| part.strip.split("=", 2) }
    time = pairs.assoc("t")&.last.to_s
    signatures = pairs.filter_map { |name, value| value if name == "v1" }
    raise BadSignature unless time.match?(/\A\d+\z/) && (Time.now.to_i - time.to_i).abs <= tolerance

    signed = "#{time}.".b + raw_body.b
    good = secrets.reject { |s| s.to_s.empty? }.any? do |secret|
      expected = OpenSSL::HMAC.hexdigest("SHA256", secret, signed)
      signatures.any? { |s| OpenSSL.secure_compare(expected, s) }
    end
    raise BadSignature unless good

    JSON.parse(raw_body)
  end

  def request(verb, path, body = nil, headers = {})
    uri = URI((ENV["KEEWAY_API_URL"] || "https://api.keeway.io") + path)
    req = verb.new(uri, { "Authorization" => "Bearer #{ENV.fetch('KEEWAY_SECRET_KEY')}", "Content-Type" => "application/json" }.merge(headers))
    req.body = JSON.generate(body) if body
    res = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 5, read_timeout: 15) { |http| http.request(req) }
    answer = JSON.parse(res.body)
    raise Error, "#{res.code} #{answer.dig('error', 'message')}" unless res.is_a?(Net::HTTPSuccess)

    answer
  rescue JSON::ParserError, SystemCallError, SocketError, Timeout::Error, OpenSSL::SSL::SSLError => e
    raise Error, e.message
  end
  private_class_method :request
end
