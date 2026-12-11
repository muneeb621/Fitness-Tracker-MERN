# FITTRACK — Demo Video Script

Use this shot list to record the required project walkthrough video (aim for 8–10 minutes).

## Before recording

1. Start MongoDB.
2. Start the backend: `cd backend && npm run dev`.
3. Start the frontend: `cd frontend && npm run dev`.
4. Run the seed if the database is empty: `cd backend && npm run seed`.
5. Sign in with `demo@fittrack.com` / `demo1234`.
6. Close unrelated tabs and notifications.

## Shot list

### 1. Introduction (0:00–0:30)
- Show the landing page and the FITTRACK brand.
- State the project goal: a full-stack fitness tracker for workouts, nutrition, progress and community.

### 2. Registration and email verification (0:30–1:45)
- Open **Create an account**.
- Show name, unique username, email, password, goal and consent checkbox.
- Submit and show the verification screen.
- Explain that a 6-digit code is emailed (show the dev code if SMTP is not configured).
- Enter the code and land on the dashboard.

### 3. Dashboard (1:45–2:30)
- Point out the greeting, streak, weekly volume chart, calorie/macro rings and recent sessions.

### 4. Workouts and tags (2:30–3:45)
- Log a workout with exercises and tags.
- Show search, type filter and tag filter.
- Edit and delete a session.

### 5. Routines (3:45–4:30)
- Create a routine with exercises.
- Select **Log workout** and show the pre-filled workout form.

### 6. Nutrition (4:30–5:45)
- Add a meal with calories and macros.
- Show the daily ring, macro bars and 7-day trend.
- Search and filter the meal history.

### 7. Progress and performance (5:45–6:45)
- Add a check-in with measurements and performance metrics.
- Show the weight chart, measurement tiles and performance panel.

### 8. Achievements and exercise history (6:45–7:30)
- Show badges and personal records.
- Open an exercise in **Exercise history** and show its progression chart.

### 9. Reports (7:30–8:00)
- Export a monthly report as PDF, CSV and Excel.

### 10. Reminders and notifications (8:00–8:30)
- Create a reminder and toggle it.
- Open the notification bell and mark items read.

### 11. Community and public profiles (8:30–9:15)
- Search an athlete, open the public profile, follow/unfollow.
- Publish a forum post and add a comment.

### 12. Settings, privacy and GDPR (9:15–9:45)
- Update the username.
- Show theme, units and notification preferences.
- Show data export and account deletion controls.

### 13. Tests and wrap-up (9:45–10:00)
- Show the terminal: `cd backend && npx jest --runInBand` → 42 passing.
- Show `cd frontend && npm run build` succeeding.
- Close with a summary of the stack and features.

## Recording tips

- Record at 1080p and keep the browser zoom at 100%.
- Use a clean database or the seeded demo account for realistic charts.
- Keep the cursor movement deliberate and pause briefly on each feature.
- Add captions for the feature names shown on screen.
