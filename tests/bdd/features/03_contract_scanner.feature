Feature: Smart Contract Scanner & Automatic Payment Reminders
  As a couple uploading vendor PDF contracts
  We want Vivaah to scan totals, deposits, clauses, and due dates automatically
  So we don't have to manually type every detail or miss a payment deadline

  Scenario: Scanning a Bridal Hair & Makeup contract extracts totals, gratuity, and scheduled reminders
    Given the couple's wedding date is "2027-10-15"
    When the user scans contract file "Cinderella_Bridez_Contract.pdf" with text:
      """
      CONTRACT AGREEMENT
      Cinderella Bridez Team: Barbie
      EVENT DATE: 10.15.2027
      Elite: Double Diamond Package — Makeup Trial & Hair Trial, Wardrobe Draping & Jewelry Assistance
      SUB-TOTAL $3,500.00
      GRATUITY (20%) $700.00
      GRAND TOTAL $4,200.00
      Retainer: 50% due upon signing.
      Hotel room required if start time is earlier than 9:30 AM.
      On Jan 15, 2027, in the amount of $2,100.00
      On Sep 15, 2027, in the amount of $2,100.00
      """
    Then the scanned vendor name should be "Cinderella Bridez"
    And the scanned vendor category should be "Bridal MUA & Hair"
    And the scanned agreed amount should be 4200 and deposit should be 2100
    And the scan should create 2 payment reminders
    And payment reminder 2 should be for amount 2100 due on "2027-09-15"

  Scenario: Scanning a Photography contract with an event-day balance clause creates an event-day reminder
    Given the couple's wedding date is "2027-09-03"
    And an existing vendor has agreed amount 10000 and deposit paid 2500
    When the user scans contract file "Urban_Phulkari_Contract.pdf" with text:
      """
      PHOTOGRAPHY SERVICES CONTRACT AGREEMENT
      Urban Phulkari Films
      10 hours of photography and cinematic videography with drone coverage and all RAW photos.
      The remaining balance will be paid on the event day.
      """
    Then the scanned vendor name should be "Urban Phulkari Films"
    And the scanned vendor category should be "Photographer & Cinematographer"
    And the scan should create 1 payment reminder
    And payment reminder 1 should be for amount 7500 due on "2027-09-03"
