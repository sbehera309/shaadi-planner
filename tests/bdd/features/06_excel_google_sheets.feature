Feature: Styled Excel & Google Sheets Master Workbook Export
  As a couple sharing or backing up our wedding plan
  We want an executive-styled Excel workbook that works identically in Excel and Google Sheets
  While protecting private financial tabs for View-Only collaborators

  Scenario: Owner exports a styled master workbook with colored tabs, live formulas, and all sheets
    Given a populated wedding workspace with events, budget, vendors, guests, and contracts
    When the workbook is exported with read-only mode "false"
    Then the workbook should include sheets "Overview & Summary, Budget & Payments, Payment Schedule, Event Timelines, Contracts Vault, Guest List"
    And the "Budget & Payments" sheet should have a frozen header row and AutoFilter
    And cell "F2" on "Budget & Payments" should use formula "D2-E2" with cached result 7500

  Scenario: View-Only collaborator exports a sanitized workbook without private financial sheets
    Given a populated wedding workspace with events, budget, vendors, guests, and contracts
    When the workbook is exported with read-only mode "true"
    Then the workbook should NOT include sheets "Budget & Payments, Payment Schedule, Contracts Vault, Gifts & Shagun"
    And the workbook should include sheets "Overview & Summary, Events & Itinerary, Guest List, Vendors Directory"
