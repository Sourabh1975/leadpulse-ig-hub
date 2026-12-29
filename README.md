# LeadPulse — Instagram CSV Leads & Outreach Hub

A fast, privacy-first, client-side web app to **import Instagram lead CSV files, visualize analytics, inspect every lead in one click, and launch Instagram DMs safely**.

**Live Demo:** https://sourabh1975.github.io/leadpulse-ig-hub/

## Privacy First
All CSV parsing, charts, outreach statuses, notes, and DM drafts run **100% locally in your browser** (`localStorage`). Your lead files are never uploaded to any server.

## Features
- **Drag & Drop CSV Import** (`Replace` or `Merge` mode, flexible column mapping)
- **Interactive Analytics (click to cross-filter):** Priority donut chart, daily timeline (IST), top source creators, and website niches
- **Search, Filters & Views:** Table ↔ Cards switch, instant search (`/`), recency/status/creator/niche filters, and `Hide possible devs/agencies` toggle
- **1-Click Lead Drawer:** Exact comment highlighting, IST timestamp, source post link, profile link, auto-saved personal notes, and status tracker (`↑`/`↓` or `J`/`K` navigation)
- **1-Click Instagram Message Composer:** 3 customizable Hinglish/English templates (`{username}`, `{name}`, `{niche}`, `{comment}`, `{source}`), copies DM to clipboard and opens `https://ig.me/m/<handle>` directly for fast, account-safe outreach
- **Export Updated CSV** including your outreach statuses, notes, and `contacted_at` timestamps
- **Dark / Light Theme** toggle

## Supported CSV Columns
Works out-of-the-box with `username` / `handle`, `profile_url`, `comment_text` / `comment`, `priority`, `relative_age`, `date_utc`, `source_creator`, `source_post_url`, `niche`, and `notes`.
Only `username` (or `handle`) is required — missing priority/profile URL fields are auto-inferred cleanly.

## Run Locally
Just open `index.html` in any browser — no build step or dependencies required.
