# Lessons

## Data the agent should reason about must be an agent tool (14 Dec 2026)

**What happened:** The Visual Crossing weather was wired only to the screen's weather boxes. The AI
could not call it, so its advice about weather came from general knowledge. This was not raised.

**Rule:** When a new data source is added to this agent, make it a tool the AI can call. A screen
widget may also read the same code directly. If it should stay screen-only, say so and ask first.
