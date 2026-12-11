# FITTRACK — User Guide

This guide walks through every part of the app. The demo account is:

```text
Email:    demo@fittrack.com
Username: alexcarter
Password: demo1234
```

---

## 1. Create an account

1. Open the app and select **Create an account**.
2. Enter your full name, a unique **username** (3–30 letters, numbers or underscores), email and a password of at least 8 characters.
3. Pick a primary goal and tick the consent checkbox.
4. Select **Create account**. A 6-digit verification code is emailed to you.
5. Enter the code on the verification screen and select **Verify & continue**.

The code expires after 10 minutes. Use **Resend code** after the 60-second cooldown if it does not arrive. In local development without SMTP configured, the code is shown on screen and printed to the backend console.

## 2. Sign in

Use either your email or your username plus your password. Unverified accounts are redirected to the verification screen.

## 3. Dashboard

The dashboard shows your greeting, current streak, weekly training volume, today's calorie and macro rings, recent sessions and quick actions.

## 4. Workouts

- Select **Log workout** to record a session.
- Add a name, type, date, duration, calories, intensity, comma-separated tags and notes.
- Add exercises with sets, reps and weight.
- Use the search box, **All types** selector and **Filter tag** box to narrow the list.
- Edit or delete any session from the table (desktop) or card (mobile).

## 5. Routines

- Select **New routine** to save a reusable template.
- Add a name, type, tags and exercises.
- Select **Log workout** on a routine card to open the workout form pre-filled with that routine.

## 6. Nutrition

- Use the date arrows to move between days.
- Select **Add meal** or the **+** button beside a meal group.
- Enter the meal name, type, calories, servings and macros.
- The daily ring and macro bars update automatically.
- The **Meal history** panel searches and filters every meal you have logged.

## 7. Progress

- Select **Add check-in**.
- Record weight, body fat, muscle mass and body measurements.
- Optionally record performance metrics: resting heart rate, VO₂ max, 5K time, bench press, squat and deadlift.
- Upload up to four progress photos per check-in.
- The weight chart, measurements and performance panels update from your latest entries.

## 8. Achievements

Badges unlock for consistency, streaks, calories and hydration. The **Personal records** table shows your heaviest set per exercise, and **Exercise history** plots progression for any exercise you have logged.

## 9. Reports

Choose a month and export your fitness and nutrition report as **PDF**, **CSV** or **Excel**.

## 10. Reminders

Create reminders with a title, time, type and repeat days. Toggle them on or off from the list.

## 11. Community

- Search public athletes by name or username.
- Open a profile to see stats and recent workouts, then follow or unfollow.
- Publish forum posts and comment on other athletes' posts.

## 12. Settings

- Update your name, username, email, age, gender, height, weight, goal and activity level.
- Changing your email sends a new verification code.
- Adjust daily calorie, macro, water and workout goals.
- Switch between dark and light themes, choose units and manage notification/privacy preferences.
- Change your password or permanently delete your account.

## 13. Support and privacy

- **Support** contains FAQs and a ticket system with threaded replies.
- **Privacy** explains what data is collected, how it is used and how to export or delete it.
- **Settings → Data controls** lets you export all personal data as JSON or delete your account.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Verification code not received | Check spam, confirm `SMTP_*` values, or use the dev code shown on screen. |
| Cannot sign in | Confirm the email is verified. Use the email or username exactly as registered. |
| Username rejected | Use 3–30 characters: letters, numbers and underscores only. |
| Charts are empty | Log at least one workout, meal or check-in for the selected period. |
| Upload fails | Use JPG, PNG, WEBP or GIF under 5 MB. |

For API details see [README.md](../README.md).
