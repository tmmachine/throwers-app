# Proposal

## Why
Currently, the application allows planning and creating workouts (`createSession`), but once a session is created, there is no way to edit its metadata, add/remove throw or strength blocks, or update actual results without deleting and recreating the session. This breaks the training and recording cycle.

## What Changes
- Add Server Actions and UI components to edit existing session metadata (date, type, phase, week, location, focus, notes).
- Add Server Actions and UI components to add, edit, and delete throw and strength blocks in an existing session, maintaining correct order indices and transactional safety.
- Allow marking a session as completed or updating its status from the detail page without losing existing data.
- Ensure all inputs are validated with Zod on the server and errors are handled gracefully.

## Capabilities

### Modified Capabilities
- `session-management`: Extend existing session management capability to support editing session details, modifying throw and strength blocks, and updating completion status.

## Impact
- Affected files: `src/app/actions.ts`, `src/lib/validation.ts`, `src/app/athletes/[athleteId]/sessions/[sessionId]/page.tsx`, and session creation components/builders.
- No breaking changes; existing sessions remain fully compatible.
