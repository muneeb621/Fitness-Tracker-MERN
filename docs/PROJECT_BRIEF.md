# Project: FITTRACK — Complete Full-Stack Fitness Tracker Web Application (MERN Stack)

Build a complete, production-ready, responsive, and accessible full-stack web application named **FITTRACK** (Tagline: *"TRAIN • TRACK • TRANSFORM"* | Hero Headline: *"NO EXCUSES, JUST PROGRESS"*) using **MongoDB, Express.js, React.js, and Node.js**.

---

## CRITICAL PROJECT FOLDER STRUCTURE RULE (STRICT REQUIREMENT)
Create **two completely separate root folders** inside the main project directory:
1. **`/backend`** — Contains all Node.js, Express.js, and MongoDB server-side code, dependencies (`package.json`), `.env` configuration, database connection, models, controllers, routes, security/logging middleware, automated backup utilities, test suite, and seed scripts.
2. **`/frontend`** — Contains all React.js client-side code, dependencies (`package.json`), assets, components, pages, context/state management, and Tailwind CSS styling.

**Execution Rule:** Do NOT mix frontend and backend files in the same root directory. Set up and configure each folder independently with its own `package.json`, clear setup & API documentation in a root `README.md`, and CORS + API proxy properly configured so `/frontend` communicates seamlessly with `/backend`.

---

## 1. Visual Theme, UI Design System & WCAG Accessibility
Design the UI with a luxury dark gym aesthetic matching the **FITTRACK** brand identity:
- **Color Palette:**
  - **Primary Background:** Deep Matte Black (`#0B0B0D`) and Dark Charcoal (`#141518`) with dark glassmorphism cards (`rgba(24, 25, 29, 0.85)`).
  - **Primary Accent:** Metallic Gold / Amber Gold (`#D4A359` to `#B8863B` linear gradient) for primary CTAs, active navigation tabs, icons, progress rings/bars, and highlighted typography.
  - **Text & Borders:** Crisp White (`#FFFFFF`), Cool Silver-Gray (`#A0A4AB`), and subtle gold hairline borders (`1px solid rgba(212, 163, 89, 0.25)`)[cite: 6].
- **Typography:**
  - Bold, italic, uppercase geometric sans-serif display headings (*Montserrat* or *Oswald* Bold Italic) matching `"FITTRACK"` and `"NO EXCUSES JUST PROGRESS"`[cite: 6].
  - Clean sans-serif body font (*Inter* or *Poppins*) for forms, tables, and logs.
- **Visual Motifs & Theme Preference:**
  - Subtle diagonal gold corner accents, glowing gold dot-grid background patterns, and custom gold outline icons (dumbbell + heartbeat pulse logo, heart pulse, rising chart, trophy)[cite: 6].
  - Include a **Theme Switcher** in User Preferences (defaulting to the signature *Dark Gold Gym* theme, with an optional *Light Mode* toggle).
- **WCAG Accessibility & Cross-Browser/Mobile Responsiveness:**
  - Adhere to **WCAG accessibility standards**: semantic HTML5 landmarks, keyboard-navigable menus/modals, visible focus rings, proper `aria-labels`, `alt` attributes on images, and high-contrast text.
  - Fully responsive across Chrome, Firefox, Safari, Edge, tablets, and mobile screens.

---

## 2. Backend Architecture (`/backend` Folder)
Organize `/backend` using a clean MVC architecture:
```text
/backend
├── /backups         # Automated JSON database backups
├── /config          # db.js (MongoDB connection)
├── /controllers     # authController.js, workoutController.js, nutritionController.js, progressController.js, communityController.js, notificationController.js, reminderController.js, supportController.js
├── /logs            # Application error & performance logs
├── /middleware      # authMiddleware.js (JWT), loggerMiddleware.js (Morgan + response time/activity logger), errorMiddleware.js, uploadMiddleware.js (Multer)
├── /models          # User.js, Workout.js, Nutrition.js, Progress.js, ForumPost.js, Notification.js, Reminder.js, SupportTicket.js
├── /routes          # authRoutes.js, workoutRoutes.js, nutritionRoutes.js, progressRoutes.js, communityRoutes.js, notificationRoutes.js, reminderRoutes.js, supportRoutes.js
├── /seed            # seedData.js (populates realistic sample users, workouts, meals, progress logs, forum posts, and notifications)
├── /tests           # auth.test.js, workout.test.js, nutrition.test.js (Jest + Supertest unit & integration tests)
├── /utils           # backupScheduler.js (node-cron automated backups)
├── .env.example     # PORT, MONGO_URI, JWT_SECRET
├── package.json
└── server.js