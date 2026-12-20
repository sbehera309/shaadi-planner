Feature: Guest List Bulk Paste & Invite Tiers
  As a couple organizing our guest list
  We want to paste numbered or inline guest lists from Notes/WhatsApp
  And classify guests into color-coded Invite Tiers (A, B, C)

  Scenario: Pasting a mixed numbered, bulleted, and inline guest list strips numbering and detects headcounts
    Given the Bulk Paste Guests modal is open for group "Groom's Friends"
    When the user pastes the guest list:
      """
      1. Aarav
      2.Meera
      - 3) Kapoor Family (4)
      4. Priya 5. Kabir
      """
    And submits the pasted guest list
    Then 5 guests should be added with clean names "Aarav, Meera, Kapoor Family, Priya, Kabir"
    And guest "Kapoor Family" should have 4 adults

  Scenario: Assigning Guest Tiers resolves consistent card colors
    Given a guest "Meera Patel" with tier "B" and no custom card color
    Then the effective guest card color should be "amber"
    Given a guest "Rohan Shah" with tier "C" and no custom card color
    Then the effective guest card color should be "purple"
