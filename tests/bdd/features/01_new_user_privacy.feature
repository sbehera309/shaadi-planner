Feature: New User Onboarding & View-Only Financial Privacy
  As a couple planning our wedding on Vivaah
  We want brand-new users to start with a completely clean workspace
  And View-Only collaborators to be blocked from seeing budgets, contracts, or prices

  Scenario: Brand-new user opens Vivaah with a completely blank slate
    Given a brand-new user launches Vivaah
    Then the workspace should have no pre-configured wedding profile
    And the workspace should contain 0 events, 0 guests, 0 vendors, and 0 budget items

  Scenario: Owner sees all financial and vendor navigation sections in the Sidebar
    Given the signed-in user has role "owner"
    When the Sidebar navigation is rendered
    Then the user should see the navigation item "Budget & Payments"
    And the user should see the navigation item "Contracts Vault"
    And the user should see the navigation item "Hair & Makeup"
    And the user should see the navigation item "Day Coordinator"

  Scenario: View-Only collaborator cannot see private financial navigation sections
    Given the signed-in user has role "viewer"
    When the Sidebar navigation is rendered
    Then the user should NOT see the navigation item "Budget & Payments"
    And the user should NOT see the navigation item "Contracts Vault"
    And the user should NOT see the navigation item "Gifts"
    And the user should see the navigation item "Guests & RSVPs"
    And the user should see the navigation item "Event Timelines"
