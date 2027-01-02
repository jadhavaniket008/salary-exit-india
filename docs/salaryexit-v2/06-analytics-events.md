# Analytics events

Source of truth: `lib/analytics/events.ts`. Events go to GA4 and/or Plausible only after analytics consent when the consent banner is on.

## Rules

- Parameters are allowlisted: `tool`, `mode`, `format`, `channel`, `scenario_id`, `placement`, `report_type`, `choice`, `partner_id`.
- Values are short category strings. A value with four or more consecutive digits is dropped, so amounts cannot pass.
- Never sent: salary or tax amounts, employer names, identifiers, document contents, email addresses, form values or report contents.
- `once` removes repeats within a page load.

## Events

`calculator_view`, `calculator_started`, `calculator_use`, `advanced_mode_open`, `scenario_loaded`, `scenario_compared`, `result_explanation_open`, `result_card_generated`, `result_card_downloaded`, `share_intent`, `share_action_completed`, `challenge_started`, `challenge_answered`, `challenge_result_viewed`, `shared_scenario_visit`, `report_preview`, `report_downloaded`, `negotiation_pack_preview`, `business_demo_started`, `business_inquiry_click`, `partnership_click`.

## Names from the brief mapped to existing events

| Brief | Used |
|---|---|
| `calculator_start` | `calculator_started` |
| `calculator_complete` | `calculator_use` |
| `topmate_click` | `offer_review_cta_click` (`lib/analytics/client.ts`) |

Payment events: `checkout_view`, `checkout_order_created`, `checkout_payment_verified`, `checkout_payment_failed`, `paid_report_generated`.

Survey events, only if the survey is enabled: `anonymous_survey_consent`, `anonymous_survey_complete`. Neither event carries pay amounts.

## Verification

Unit tests cover the sanitiser. GA4 DebugView and Plausible were not checked. Test on a preview with a separate measurement ID so automated runs do not reach production analytics.
