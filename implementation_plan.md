# Implementation Plan: Teacher Data Migration (Firestore to RTDB)

This plan outlines the steps to migrate teacher/staff data from the legacy Firestore database into the new Unified Realtime Database (`authorizedStaff` node).

## User Review Required

> [!IMPORTANT]
> **Firestore Service Re-activation**: I will re-enable the Firestore service in `firebase-config.ts` to allow the app to fetch the legacy data.
> **Mapping logic**: I will assume the Firestore collection is named `guru` and fields are `nama`, `email`, and `posisi`. Please correct me if these are different.

## Proposed Changes

### [Core] [firebase-config.ts](file:///d:/DATA/PROJEK/SiPAKSa%20-%20v1/src/firebase-config.ts) [MODIFY]
- Initialize and export `db` (Firestore) alongside `auth` and `rtdb`.

### [Pages] [MigrationPage.tsx](file:///d:/DATA/PROJEK/SiPAKSa%20-%20v1/src/pages/MigrationPage.tsx) [MODIFY]
- Add an "Import Data Guru from Firestore" module.
- Implement the migration function:
    - Fetch all docs from Firestore `guru` collection.
    - Check for duplicates in RTDB `authorizedStaff` based on email.
    - Create new records in RTDB for missing teachers.
- Keep the existing "Migration 100% Complete" UI but add this as a specific "Maintenance/Sync" tool.

## Open Questions

- **Collection Name**: Is the Firestore collection name `guru`, `teachers`, or something else?
- **Field Mapping**: Does the Firestore document use `nama` or `name`? `posisi` or `position`?

## Verification Plan

### Automated Tests
- I will simulate a migration check using the browser tool if possible, or verify by reading the RTDB state after the migration runs.

### Manual Verification
- The user should check the **Daftar Staf** (Staff list) after running the migration to ensure all names and emails are correct.
