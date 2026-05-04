# LockIn

LockIn is a React + Chrome Extension productivity app that helps you make a daily schedule and stay accountable. If you miss a task or procrastinate, LockIn can trigger focus mode, play an annoying alarm, show a full-screen overlay, and redirect you back to your task page.

## Features

- Daily task scheduling
- Start and end times for each task
- Task completion tracking
- Automatic overdue detection
- Focus mode overlay
- Annoying alarm mode
- Escape phrase unlock
- Local storage persistence
- Planned Chrome extension support for redirecting and blocking distractions

## Tech Stack

- React
- TypeScript
- Vite
- Tailwind CSS
- Chrome Extension Manifest V3

## Project Structure

```txt
lockin/
├─ apps/
│  ├─ web/
│  │  ├─ src/
│  │  │  ├─ App.tsx
│  │  │  ├─ main.tsx
│  │  │  └─ index.css
│  │  ├─ package.json
│  │  └─ vite.config.ts
│  │
│  └─ extension/
│     ├─ public/
│     │  └─ manifest.json
│     └─ src/
│        ├─ background/
│        ├─ blocked/
│        ├─ content/
│        ├─ option/
│        ├─ popup/
│        └─ shared/
├─ CLAUDE.md
└─ README.md
```