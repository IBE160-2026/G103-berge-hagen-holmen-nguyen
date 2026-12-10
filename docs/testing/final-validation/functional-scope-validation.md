# 23. AI-Assisted Planning Validation

TripWeaver Norway supports an optional external AI model in addition to the built-in planner.

The AI integration was tested with an OpenAI-compatible API endpoint.

The tested configuration used:

- Provider: OpenAI-compatible server
- Model: `grok-4.3`
- API endpoint: `https://api.x.ai/v1`

The application successfully tested the connection and displayed:

> Works: Local model · grok-4.3 answered

This demonstrates that the AI provider can be configured independently from the built-in planner.

![AI model configuration](image.png)

## Result

**PASS**

---

# 24. Natural-Language Request Processing

A more complex natural-language request was used to test whether the AI integration could interpret a broad travel request.

The request included:

- one week in Southern Norway
- fishing
- hotel
- kayaking
- diving
- jet skiing
- boxing
- football
- challenging hiking
- wine tasting

The planning process identified the request and used:

> Grok · grok-4.3

for interpreting the request.

The system then moved into a separate research phase using:

> Grok · grok-4.3, with web search

![Researching and planning trip](../evidence/reisemuligheter.png)

## Result

**PASS**

---

# 25. AI Web Research Validation

The AI-assisted planner generated several targeted research queries based on the user's request.

Observed searches included:

- challenging hikes in Southern Norway in December
- wine tasting in Southern Norway
- football matches in Norway in December 2026
- kayaking, diving, jet skiing and fishing around Stavanger or Kristiansand
- boxing events in Norway
- vineyard opening information
- sea fishing around Stavanger
- winter kayaking
- winter diving and jet skiing

This demonstrates that the application does not rely on one generic search.

Instead, the user's request is broken into several smaller research tasks.

![AI research process](../evidence/prosess-updatering.png)

The planner also continued with structured provider data after the web research.

Examples shown during the test include:

- MET Norway weather for Stavanger
- Open-Meteo weather for Kristiansand
- daylight data
- external web research

This demonstrates a hybrid architecture where AI research is combined with structured travel-data providers.

## Result

**PASS**

---

# 26. Complex Trip Generation

The research process successfully produced a larger Southern Norway itinerary.

The generated trip included multiple days and several activity categories requested by the user.

The resulting interface demonstrated:

- itinerary generation
- activities distributed across days
- location information
- weather considerations
- map integration
- trip warnings
- travel planning constraints
- plan modification controls

![Generated Southern Norway trip](../evidence/søker-opp-steder.png)

This test is more demanding than the Bergen/Flåm and Oslo test cases because it combines several unrelated activity requests in one natural-language prompt.

## Result

**PASS**

---

# 27. Built-In Planner and AI Provider Comparison

TripWeaver Norway can operate with two planning approaches.

### Built-in planner

The built-in planner handles common trip-planning requests without requiring an external AI key.

This improves:

- reproducibility
- demo reliability
- offline or limited-API operation
- assessment reliability

### External AI provider

An external compatible AI model can be configured for:

- more unusual requests
- broader natural-language interpretation
- research
- conversational plan changes

The tested AI provider successfully interpreted a complex request and initiated relevant web research.

This supports the architectural decision that AI is an optional enhancement rather than a mandatory dependency for the entire application.

## Result

**PASS**

---

# 28. AI and External Data Separation

The test also demonstrates an important TripWeaver design principle.

AI is used for:

- interpreting user requests
- deciding what should be researched
- assisting with planning

Structured providers are still used for factual information such as:

- weather
- daylight
- locations
- transportation
- geographic information

This reduces the risk of using AI-generated text as the only source of factual travel information.

The tested workflow can be summarised as:

```text
Natural-language request
        ↓
AI / built-in interpretation
        ↓
Research requirements
        ↓
Web search + structured providers
        ↓
Weather / places / transport / daylight
        ↓
Planner
        ↓
Itinerary
```

## Result

**PASS**

---

# 29. Additional Functional Evidence Summary

| Capability                              | Evidence                            | Result |
| --------------------------------------- | ----------------------------------- | ------ |
| External AI configuration               | `AI-model.jpeg`                     | PASS   |
| AI model connectivity                   | `AI-model.jpeg`                     | PASS   |
| Complex natural-language interpretation | `søker-opp-steder.png`              | PASS   |
| AI-assisted web research                | `prosess-updatering.png`            | PASS   |
| Multiple research queries               | `prosess-updatering.png`            | PASS   |
| Weather provider integration            | `prosess-updatering.png`            | PASS   |
| Multi-day itinerary generation          | `reisemuligheter.png`               | PASS   |
| Map integration                         | `reisemuligheter.png`               | PASS   |
| Plan modification interface             | `reisemuligheter.png`               | PASS   |
| Built-in planner fallback               | Existing Bergen/Flåm and Oslo tests | PASS   |

These tests strengthen the evidence that TripWeaver Norway supports both a deterministic built-in planning flow and optional AI-assisted planning for more complex requests.

---

## Integrated QA evidence – 10 December 2026

The core desktop planning and trip persistence flows were exercised on Vercel (M01–M08). Built-in planner works without an external key; external Grok is documented from prior group evidence only. Cost reconciliation, mobile layout switching, network errors and accessibility are partial (M05/M09/M10/M12). See [manual browser report](manual-browser-report.md), [integrated automated run](integrated-qa-report.md) and [bug log](../bug-log.md). This update does not expand MVP scope or claim full release verification. The existing README lists packing list as removed, while the Vercel UI displays a Packing tab; clarify final scope with the team.
