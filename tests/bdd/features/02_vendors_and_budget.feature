Feature: Vendor Booking, Budget Auto-Sync & Payment Editing
  As a wedding planner or couple
  When we finalize a vendor contract and record or edit deposits
  Budget & Payments should stay automatically synchronized without manual double entry

  Scenario: Shortlisting a vendor keeps it out of committed budget until confirmed
    Given an empty wedding planning workspace
    When the user adds a "shortlisted" vendor named "Lotus Mandap Decor" in category "Mandap & Floral Decorator" with agreed amount 22000 and deposit 0
    Then Budget & Payments should contain 0 line items
    When the user confirms vendor "Lotus Mandap Decor" with agreed amount 20000 and deposit 5000
    Then Budget & Payments should contain 1 line item
    And the budget item for "Lotus Mandap Decor" should have category "Decor & Mandap", actual cost 20000, paid amount 5000, and status "partial"

  Scenario: Editing an installment updates both Budget & Payments and the linked Vendor
    Given an empty wedding planning workspace
    When the user adds a "confirmed" vendor named "Royal Cinema Studio" in category "Photographer & Cinematographer" with agreed amount 10000 and deposit 2500
    And the user edits the first payment installment for "Royal Cinema Studio" to amount 10000 paid by "bride_side"
    Then the budget item for "Royal Cinema Studio" should have category "Photography & Film", actual cost 10000, paid amount 10000, and status "paid"
    And the vendor "Royal Cinema Studio" should show deposit paid 10000

  Scenario: Deleting a confirmed vendor removes its auto-linked budget entry
    Given an empty wedding planning workspace
    When the user adds a "confirmed" vendor named "Pulse DJ Crew" in category "Choreographer & DJ" with agreed amount 7500 and deposit 1500
    And the user deletes vendor "Pulse DJ Crew"
    Then Budget & Payments should contain 0 line items
