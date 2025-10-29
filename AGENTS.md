# Repository Guidelines
Use this guide to keep the MRZ reader application consistent, secure, and easy to iterate on. The project is a React Router + Vite app that runs OCR locally through Tesseract.js.

## Project Structure & Module Organization
- `app/root.tsx` wires shared layout, metadata, and the global stylesheet `app/app.css`.
- Route modules live in `app/routes/`, coordinated by `app/routes.ts` and the framework-generated `app/routes/+types`.
- Feature-specific UI blocks and helpers live beside their consumers (`app/welcome`, component files ending in `.tsx`) to encourage co-location.
- Static assets and the favicon live under `public/`; tweak bundler behavior in `react-router.config.ts` and `vite.config.ts`.

## Build, Test, and Development Commands
- `npm run dev` launches the Vite dev server with React Router's file-based routing.
- `npm run build` performs a production build that outputs to `build/`.
- `npm start` serves the built bundle via `react-router-serve`, mirroring deployment behavior.
- `npm run typecheck` runs route type generation and `tsc` to catch schema mismatches before commit.

## Coding Style & Naming Conventions
- Follow TypeScript + JSX with 2-space indentation and double quotes, matching existing modules.
- Export default React components with PascalCase names; hooks and helpers stay camelCase (`useMrzWorker`).
- Keep side-effect logic inside hooks or handlers; prefer `const` and explicit return types for shared utilities.
- Use Tailwind utility classes for styling; extend shared styles in `app/app.css` when utilities are insufficient.

## Testing Guidelines
- Automated tests are not configured yet—add Vitest + Testing Library colocated as `app/__tests__/feature.test.tsx` or near the component.
- Target at least 80% statement coverage for OCR parsing helpers, and snapshot UI only when necessary.
- Run `npx vitest run --coverage` before opening a PR; supplement with `npm run dev` for manual camera/OCR smoke checks.

## Commit & Pull Request Guidelines
- No git history is present; adopt Conventional Commits (`feat:`, `fix:`, `chore:`) for clarity and changelog generation.
- Each PR should describe the change, list manual test steps, and attach UI screenshots or GIFs when the view changes.
- Reference related issues in the PR description (`Closes #123`) and request review from another contributor before merge.

## Security & Configuration Tips
- Do not commit documents containing real passport data; obfuscate MRZ samples before sharing.
- When adjusting OCR settings, document new values in the PR and keep worker initialization within the browser sandbox.
