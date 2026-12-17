---
name: system-diagram-visualizer
description: >-
  Project-local skill for WhatNote. Reads project source files (routes, schemas,
  IndexedDB/SQL tables, API clients, UI components) and synthesizes accurate
  visual diagrams (User Flow, System Architecture, ERD, Sequence/OAuth Flow)
  for Business Analysis (BA) and Developer documentation or interactive Study views.
---

# System Diagram Visualizer (WhatNote Project Skill)

Use this skill whenever you need to inspect real codebase files and render a visual,
accurate diagram of how users, UI modules, local/remote servers, and databases connect.

## 1. Ground-Truth Codebase Discovery (Never Guess)
Before drawing any diagram, inspect the real source files to extract verified nodes and edges:
1. **Routes & Entry Points:** `apps/web/src/App.svelte`, `legacy/server.js`
2. **Data Models & Schemas (ERD):** `packages/shared/src/index.ts`, `apps/web/src/lib/db.ts`, `supabase/schema.sql`
3. **External Integrations (Sequence / Auth):** `apps/web/src/lib/gcal-api.ts`, `apps/web/src/lib/env.ts`
4. **Feature Modules:** `apps/web/src/components/*.svelte`, `apps/web/src/components/study/*.svelte`

## 2. Choose the Right BA / Dev Diagram Type
| Goal | Diagram Type | Key Elements |
| :--- | :--- | :--- |
| Understand user journeys & screens | **User Flow / Sitemap** | Actor → Entry Screen → Decision Diamond → Target View / Action |
| Understand how modules talk | **System Architecture** | Browser (SPA + IndexedDB) ↔ Local Server (`127.0.0.1:3000`) ↔ External APIs (Google Calendar, GitHub, Supabase) |
| Understand data tables & relations | **ERD (Entity-Relationship)** | Tables with PK (`id: uuid`), FK, cardinality (`1 — N`, `N — N`), soft-delete (`deletedAt`) |
| Understand auth / sync step-by-step | **Sequence Diagram** | Lifelines (User, Web App, Google OAuth, Calendar API) + numbered request/response arrows |

## 3. Visual Design Rules (WhatNote Notebook Aesthetic)
- **Palette:** Paper `#FAFAFA`, crisp ink `#18181B` (`1.5px–2px` strokes), Cobalt accent `#2563EB`, sticky-note fills (`#FEF9C3` yellow, `#DCFCE7` mint, `#E0F2FE` sky, `#F3E8FF` lavender, `#FFEDD5` peach, `#FFE4E6` rose).
- **Readability:** Short labels (2–5 words per node), explicit directional arrowheads, distinct dashed lines for async/optional sync vs solid lines for direct calls.
- **Interactive Web Output:** Prefer clean SVG or HTML+SVG node-edge diagrams where clicking any node highlights connected edges and shows both **BA Perspective** (business role, user impact) and **Dev Perspective** (exact file path, protocol, data contract).
- **Markdown Output:** Use Mermaid (`flowchart LR`, `sequenceDiagram`, `erDiagram`) with quoted labels whenever special characters appear.
