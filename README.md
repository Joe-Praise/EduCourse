# EduCourse Web

React frontend for **[EduCourse](https://educourse.praisealimi.com)**, an e-learning platform where building professionals take safety courses, track progress and earn certificates, and where instructors publish courses.

The API lives in a separate repository: **[EduCourse-backend](https://github.com/Joe-Praise/EduCourse-backend)**.

**Stack:** React 18 · TypeScript · Vite · Redux Toolkit · React Router · Tailwind CSS · Tiptap · GSAP · Playwright · Sentry

## Features

- **Learners:** browse and search courses, watch lessons, track progress, earn certificates, leave reviews and keep a wishlist.
- **Instructors:** a dashboard, a course builder and a rich-text lesson builder.
- **Everyone:** blog, FAQs, instructor pages and public profiles.
- **Live notifications** over server-sent events.
- **Feature flags** set through environment variables. AI quizzes are on by default; AI recommendations and learning paths are off. Generating AI content needs a separate agent service that is not part of this project.

## Running locally

You need Node.js 22 and a running copy of the [backend](https://github.com/Joe-Praise/EduCourse-backend#running-locally), which listens on `http://localhost:3050` by default.

```bash
git clone https://github.com/Joe-Praise/EduCourse.git
cd EduCourse
npm install
cp .env.example .env.local
npm run dev                  # http://localhost:5173
```

The defaults work for local development, so you can leave `.env.local` as it is.

| Variable | Purpose |
|---|---|
| `VITE_PORT` | Port of the local API. Defaults to `3050` |
| `VITE_MODE` | `dev` (default) uses the local API; `prod` uses the production one |
| `VITE_PRODUCTION_URL` | API address used when `VITE_MODE=prod` |
| `VITE_SENTRY_DSN` | Sentry error tracking. Leave empty to disable |
| `VITE_FF_<name>` | Overrides a feature flag in [`src/lib/featureFlags.ts`](src/lib/featureFlags.ts) |

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Playwright smoke tests |

Before the first test run, install the browser with `npx playwright install chromium`. The smoke tests cover the frontend only and don't need the API.

CI runs the typecheck, lint, build and smoke tests on pull requests to `main`.

## Project structure

```
src/
├── App/            App shell, layout and protected routes
├── Routes.tsx      Route table; pages are lazy-loaded
├── pages/          One folder per page
├── features/       Feature code: course builder, lectures, blog, profile and more
├── patterns/       Reusable interface patterns
├── ui/             Base interface components
├── redux/          Store, reducers, actions and API clients
├── hooks/          Shared React hooks
└── lib/            Feature flags, motion helpers, Sentry setup
```

## Contributing

Issues and pull requests are welcome. For anything large, please open an issue first. Run `npm run typecheck`, `npm run lint` and `npm run test:e2e` before opening a pull request.

## License

The source code is released under the [MIT License](LICENSE). Images and other media are not covered by it and may belong to third parties.
