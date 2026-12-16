# Design

## Context
See proposal.md - Why.

## Goals / Non-Goals

**Goals:**
- Enable full editing of session metadata, throw blocks, and strength blocks.
- Ensure transactional integrity and strict server-side Zod validation.
- Provide a clean mobile-first UI on the session detail page (`src/app/athletes/[athleteId]/sessions/[sessionId]/page.tsx`) or an edit view.

**Non-Goals:**
- Historical versioning of workout plans vs actuals.
- Complex analytics or multi-user permissions in this scope.

## Decisions

- **Decision 1:** Reuse or share workout builder components (`src/app/athletes/[athleteId]/sessions/new/workout-builder.tsx`) or adapt them for editing mode to prevent code duplication.
- **Decision 2:** Implement `updateSession` Server Action in `src/app/actions.ts` handling session updates and replacing/upserting blocks within a single SQLite transaction.

## Risks / Trade-offs

- [Risk] Concurrent edits or orphan blocks → [Mitigation] Wrap database operations in a transaction and validate `athleteId` ownership.
- [Risk] Complex state management in the edit form → [Mitigation] Keep form state clean and leverage React form actions with Zod validation.
