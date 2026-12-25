class Order < ApplicationRecord
  def self.mark_paid(reference)
    # Changes one row the first time and none after that, so repeats are safe.
    changed = where(reference: reference, status: "pending").update_all(status: "paid", updated_at: Time.current)
    logger.info("Order #{reference} is paid. Ship it.") if changed == 1
  end
end
