# Node Modules Index

A Next.js tool for macOS that helps you locate, audit, and manage `node_modules` folders across your projects. Scan any directory, inspect folder sizes, toggle Spotlight indexing, and remove redundant packages with a single click.

## Features

- 🔍 **Recursive scanner** – crawl a root directory and list every nested `node_modules` folder.
- 📊 **Folder insight** – display total file counts and aggregate size for each hit.
- 🚦 **Spotlight status** – surface whether Spotlight is indexing the folder (red = indexed, green = hidden).
- 🛡️ **Indexing controls** – create or remove the `.metadata_never_index` marker to keep Spotlight in check.
- 🧹 **Clean-up actions** – delete bulky `node_modules` folders without leaving the UI.
- ♻️ **Quick refresh** – rescan on demand to stay up-to-date.

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Run the development server:

   ```bash
   npm run dev
   ```

3. Visit `http://localhost:3000` and provide the root directory you would like to scan.

> **Heads-up:** File system operations run on the server, so keep the Next.js dev server running locally on macOS when interacting with Spotlight controls or deleting directories.

## Project Structure

- `app/` – App Router entry points and global styles.
- `components/` – Reusable UI primitives and node_modules management widgets.
- `lib/` – Filesystem helpers, formatting utilities, and Spotlight helpers.
- `types/` – Shared TypeScript contracts between the UI and API routes.
- `app/api/node-modules/` – Route handlers that power scanning, indexing, and deletion.

## Scripts

- `npm run dev` – Start the Next.js development server.
- `npm run build` – Create an optimized production build.
- `npm run start` – Serve the production build.
- `npm run lint` – Run ESLint against the project.

## macOS Spotlight Notes

The app uses the presence of a `.metadata_never_index` file inside each `node_modules` folder to determine Spotlight indexing status. Removing the file re-enables indexing; creating it stops Spotlight from scanning that directory. These operations require local filesystem access and may prompt for permissions on first use.
