# 🚀 ProjectFlow — AI-Driven Project Management Tool

Full-stack project management platform with an AI Assistant that automates task updates, board triage, and analytics.

🌐 **Live Application:** [Open ProjectFlow](https://project-management-tool-with-ai-assistant.vercel.app/)

---

## 🔑 Demo Access

Pre-seeded workspace (**FinTrack Mobile App**) with ready tasks, team members, and charts:

* **Email:** `demo.user@example.com`
* **Password:** `password123`

---

## ✨ Features Showcase

### 1. 🤖 AI Assistants Workflow

ProjectFlow provides **two dedicated AI assistants** tailored to different workspaces (built on a shared chat shell) so task operations and analytics stay cleanly separated:

#### Kanban AI Assistant (`KanbanChat`)
**What it is:** Natural-language copilot for multi-task edits, board triage, and quick project summaries without manual card-by-card clicking.  
**How to use it:** Open the assistant on the Kanban board, type a prompt, review the proposed plan (`CHANGES:`), and click **Apply** or **Cancel** (with instant `Applied` / `Cancelled` status banners).

<p align="center">
  <img src="./assets/gifs/AI_Chat_Kanban.gif" alt="Kanban AI Assistant Demo" width="100%" />
</p>

#### Analytics AI Assistant (`AnalyticChat`)
**What it is:** Dedicated assistant on the **Analytics / Diagrams** page for managing charts, dynamic date presets (`today`, `this_week`, `this_month`, `custom`), and personal dashboard layouts.  
**How to use it:** Ask to create, edit, filter (by metric, priority, member, or date preset), reorder, hide, or delete diagrams. Preview the proposed `DIAGRAM CHANGES:` (including combined `CREATE` + `REORDER` batches with resolved diagram names and member hover tooltips) and confirm with **Apply** / **Cancel**.

<p align="center">
  <img src="./assets/gifs/AI_Chat_Analytic.gif" alt="Analytics AI Assistant Demo" width="100%" />
</p>

---

### 2. 📊 Interactive Analytics & Diagrams

#### Zoom & Focused Inspection
**What it is:** Full-screen modal view for dense charts and tooltips.  
**How to use it:** Click a diagram to inspect exact values and proportions.

<p align="center">
  <img src="./assets/gifs/Diagram_Open.gif" alt="Diagrams Zoom Demo" width="100%" />
</p>

#### Reordering & Visibility Management
**What it is:** Layout manager for the analytics grid.  
**How to use it:** Drag cards to change their order or toggle visibility without losing saved chart configurations.

<p align="center">
  <img src="./assets/gifs/Diagram_Order.gif" alt="Diagrams Order and Visibility Demo" width="100%" />
</p>

#### Live Diagram Editing
**What it is:** Inline widget editor for switching how project metrics are sliced.  
**How to use it:** Change chart types (`pie`, `donut`, `bar`), swap metrics, or narrow down to a specific assignee or status.

<p align="center">
  <img src="./assets/gifs/Diagram_Edit.gif" alt="Diagrams Editing Demo" width="100%" />
</p>

---

### 3. 📋 Kanban Board & Task Operations

#### Drag-and-Drop Transitions
**What it is:** Direct status movement across workflow columns.  
**How to use it:** Drag a card between **Todo**, **In Progress**, and **Done** to persist changes and refresh column counters.

<p align="center">
  <img src="./assets/gifs/Drag_and_drop.gif" alt="Kanban Drag and Drop Demo" width="100%" />
</p>

#### Task Details & Inline Updates
**What it is:** Side/detail editing for task specs during active work.  
**How to use it:** Open a task, update **priority**, **status**, **assignees**, **description** etc, and save to sync the board.

<p align="center">
  <img src="./assets/gifs/Task_Update.gif" alt="Task Update Demo" width="100%" />
</p>

#### Filtering & Sorting
**What it is:** Multi-criteria board query controls for large backlogs.  
**How to use it:** Combine filters (**assignee**, **category**, **priority**, **date**, **status** etc) and adjust sort order on the fly.

<p align="center">
  <img src="./assets/gifs/Kanban_Filters.gif" alt="Kanban Filters and Sorting Demo" width="100%" />
</p>

#### Hot Tasks Focus
**What it is:** One-click triage toggle for urgent items.  
**How to use it:** Enable **Hot Tasks** to surface items that are:
* assigned to **you**,
* due **today** or **overdue**,
* in **Todo** or **In Progress**.

Turning it off restores your previous filters without wiping them out.

<p align="center">
  <img src="./assets/gifs/Hot_Tasks.gif" alt="Hot Tasks Demo" width="100%" />
</p>

#### Board Utilities & Controls
**What it is:** Quick workspace toggles for cleaner demos and deep focus.  
**How to use it:** Show or hide UI helpers, manage columns, and check **declined** tasks without leaving the board.

<p align="center">
  <img src="./assets/gifs/Kanban_Utils.gif" alt="Kanban Utilities Demo" width="100%" />
</p>

---

### 4. 🎨 Personalization & Themes

**What it is:** Workspace-wide visual customization for contrast and brand accents.  
**How to use it:** Switch **light/dark** mode and **highlightColor**, then open a project to verify contrast on cards and charts.

<p align="center">
  <img src="./assets/gifs/Personalisation.gif" alt="Personalization and Themes Demo" width="100%" />
</p>

---

## 🛠️ Tech Stack

* **Frontend:** React 19, TypeScript, Vite, React Router v7
* **State & Data:** Zustand, TanStack Query
* **UI & Styling:** Tailwind CSS v4, Lucide React, clsx, `@hello-pangea/dnd`
* **Backend & AI:** Firebase (Auth & Firestore), Google Gemini API (`@google/generative-ai`)

---

## 💡 Engineering Highlights

* **Controlled AI Mutations:** Natural-language plans require explicit confirmation before writing to Firestore.
* **Responsive State:** Optimistic UI updates backed by TanStack Query caching and Zustand stores.
* **Strict Quality:** Typed TypeScript modules with ESLint enforcement.

---

## 👤 Author

* **Developer:** Yura Sab
* **GitHub:** [@YuraSab](https://github.com/YuraSab)