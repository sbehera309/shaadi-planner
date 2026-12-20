Feature: Event Timelines (Run-of-Show) & Apple Calendar Sharing
  As a couple coordinating a multi-day Desi wedding
  We want parallel/overlapping timeline blocks to calculate accurate times
  And share group-specific Apple Calendar schedules with family and bridal party

  Scenario: Overlapping lunch and family portraits calculate parallel start times without delaying Vidaai
    Given a ceremony timeline starting at "12:00" with segments:
      | title                               | duration | category | parallel | offset |
      | Ceremony Concludes                  | 15       | ritual   | false    | 0      |
      | Invite Wedding Guests to Lunch      | 60       | food     | false    | 0      |
      | Family & Group Portraits at Mandap  | 45       | photo    | true     | 10     |
      | Vidaai Send-Off                     | 30       | ritual   | false    | 0      |
    When the timeline schedule is computed
    Then segment 2 should run from "12:15 PM" to "1:15 PM"
    And segment 3 should run in parallel from "12:25 PM" to "1:10 PM"
    And segment 4 should run from "1:15 PM" to "1:45 PM"

  Scenario: Exporting a group-filtered Apple Calendar includes only that group's segments
    Given a Reception event on "2027-10-15" starting at "18:30" with Run-of-Show segments for Bridesmaids and Parents
    When the couple exports an Apple Calendar feed filtered for group "parents" with a 15 minute reminder
    Then the ICS calendar should contain 1 event
    And the ICS calendar should include "Parents' Welcome Speech"
    And the ICS calendar should include a 15 minute alert trigger
