# Tatakae — agent navigation (read this first)

Short map so agents **do not** load full `PRODUCT_SPEC.md` or `ARCHITECTURE.md` unless the task needs them. Open **only the sections** listed below.

Expo SDK 58 · Router in `src/app/` · Offline SQLite · UI strings in `src/i18n/en.ts` · Product numbers in `src/config/product.ts`.

## Layers (top → bottom)

| Layer | Path | Role |
|--------|------|------|
| Screens | `src/app/` | Expo Router routes only; no SQL |
| UI | `src/ui/` | Components, theme (`ui/theme/tokens.ts`), focus views |
| Hooks | `src/hooks/` | `useStats`, `useFocusTotals`, `useHome`, `useQuery` + topics |
| Services | `src/services/` | Orchestration, `Clock`, `dataEvents`, demo, notifications |
| Repositories | `src/db/repositories/` | SQL via `SqlDb`; `scope.ts` for stats filter |
| Domain | `src/domain/` | Pure logic + tests; no RN/Expo/DB imports |
| Config | `src/config/` | `product.ts` (HYPOTHÈSE PRODUIT), keys |

Data flow for reads: screen/hook → service or repository → domain helpers. Writes: service → `db.transaction` → repositories.

## Task → code (start here)

| Task | Primary files |
|------|----------------|
| Quests list / filters | `src/app/(tabs)/quests.tsx`, `src/domain/quests.ts`, `src/services/questService.ts` |
| Campaigns (Quests > Event, Winter Arc…) | `domain/campaigns.ts`, `services/campaignService.ts`, `repositories/campaigns.ts`, migration 023, `ui/campaigns/*`, `app/campaign/[id].tsx`, `app/admin/campaign(s).tsx`, `server/api/src/campaigns.ts`, `server/db/migrations/003_event_campaigns.sql`; `PRODUCT_SPEC.md` §15 |
| New / edit quest form | `src/app/quest/new.tsx`, `quest/*/[id]/info.tsx`, `ui/components/QuestFormFields.tsx`, `questService.ts` |
| New / edit objective (competence) | `src/app/competence/new.tsx`, `competence/edit/[id].tsx`, `ui/why/ObjectiveForm.tsx`, `ImageChoice.tsx`, `whyService.ts` |
| Habit detail / edit | `src/app/quest/habit/[id].tsx`, `src/db/repositories/habits.ts`, `src/domain/habits.ts`, `habitStyle.ts` |
| Task detail | `src/app/quest/task/[id].tsx`, `src/db/repositories/tasks.ts` |
| Home / calendar / radar | `src/app/(tabs)/index.tsx`, `ui/home/HomeScreenBody.tsx` (mini Discipline radar, last 7 days, `useRecentDiscipline`), `HomeScreenToolbar.tsx` (theme + sound above the next quest), `useHome.ts`, `WeekCalendar.tsx` |
| Stats Summary layout / verdict strip | `StatsModeContent.tsx` (`SummaryMode`), `ui/components/StatsVerdictStrip.tsx`, `weakestAxis` in `domain/discipline.ts`; `PRODUCT_SPEC.md` §11 |
| Discipline radar (Stats > Summary) | `domain/discipline.ts`, `hooks/useDiscipline.ts`, `ui/components/DisciplineSection.tsx`, `DisciplineRadar.tsx`; Focus form = `StatsFormSection.tsx` (Pomodoro); `PRODUCT_SPEC.md` §7 |
| Fixed categories / character stats | `PRODUCT.categories.fixed`, migration 024, `repositories/categories.ts`, `repositories/categoryStats.ts`, `domain/categoryStats.ts`, `useCharacterStats.ts`, `ui/components/CharacterRadar.tsx`, `ui/components/CharacterSection.tsx` (Stats summary), `CategoryManagerList.tsx`; `PRODUCT_SPEC.md` §12 |
| Stats / scope / heatmap | `src/app/(tabs)/stats.tsx`, `useStats.ts`, `domain/stats.ts`, `repositories/stats.ts`, `scope.ts`, `Heatmap.tsx` |
| Session history | `src/app/sessions.tsx`, `listSessionHistory` in `repositories/stats.ts` |
| Manual / edit session | `src/app/session/new.tsx`, `session/[id]/edit.tsx`, `sessionService.ts`, `domain/sessionEdit.ts` |
| Focus / timer | `src/app/focus/`, `ui/focus/*`, `domain/timer/machine.ts`, `SessionRuntime.tsx`, `sessionService.ts` |
| Goals / header totals | `useFocusTotals.ts`, `useHeaderData.ts`, `domain/goals.ts`, `domain/totals.ts`, `goalService.ts` |
| Notifications | `notificationService.ts`, `domain/notifications.ts`, `services/notifications/` |
| Demo data | `settings/data.tsx`, `services/demo/seedDemo.ts`, `domain/demoData.ts` |
| Profile / onboarding | `onboarding.tsx`, `ui/onboarding/*` (before/after boards: `ProjectionSteps.tsx` + `domain/onboardingProjection.ts`), `domain/onboardingPlan.ts`, question layouts (`ui/onboarding/questionLayout.ts`: image on top or live chat `OnboardingChat.tsx`, admin switch in the HUD; answers as full-width `OptionRow.tsx`), `PRODUCT.onboarding`, `profileService.ts`, `settings/*`. Short run v2: `ui/onboarding/OnboardingV2.tsx` (hook → name → fights → phone time → shock years → pace → forge → class reveal → oath → first fight), `PRODUCT.onboarding.v2`, `screenYearsOfLife` / `projectFightStats` in `domain/onboardingPlan.ts`, `services/onboardingV2Service.ts` ("same time tomorrow?" offered on the session summary via `APP_STATE_KEYS.firstFightReminder`) |
| Guided tour of Home + one-time tab tips | `ui/tour/*` (anchors in `AppHeader`, `HomeWhyQuestCard`, Home start button, `TabBar`; `TabHints` on Training/Stats/Settings), `APP_STATE_KEYS.tutorial`, `APP_STATE_KEYS.tabHintsSeen` |
| DB schema / migrate | `src/db/migrations/`, `migrate.ts`, `ARCHITECTURE.md` §3 |
| Cloud sync / account | `settings/account.tsx`, `app/auth/*` (sign-in, sign-up, forgot/reset password and email code via Neon Auth email OTP), `ui/auth/*`, `domain/auth.ts`, `services/sync/*` (`authClient`, `accountService`), `repositories/syncOutbox.ts`, `syncApply.ts`, migration 018, `server/api/`, `neon.ts`, `ARCHITECTURE.md` §11 #13 |
| Screen time (stats) | `domain/screenTime.ts`, `services/screenTimeService.ts`, `hooks/useScreenTime.ts`, `ui/components/StatsScreenTimeMode.tsx`, `ScreenTimeRuntime.tsx`, migration 022, native `ScreenTimeReader.kt` / `TatakaeScreenTimeView.swift` / `targets/device-activity-report`; `docs/APP_BLOCKER.md` §1 |
| World leaderboard | `app/(tabs)/leaderboard.tsx`, `domain/leaderboard.ts`, `services/leaderboardService.ts`, `services/leaderboard/*`, `hooks/useLeaderboard.ts`, `ui/leaderboard/*`, `LeaderboardRuntime.tsx`, `server/api/src/leaderboard.ts`, `server/db/migrations/004_leaderboard.sql`; `PRODUCT_SPEC.md` §16, `ARCHITECTURE.md` §11 #15 |
| App Blocker | `docs/APP_BLOCKER.md`, `services/blockerService.ts`, `domain/blocker/*`, `app/settings/blocker/*`, `modules/tatakae-blocking/`, `targets/`; no fake native success |

## Task → doc sections (not whole files)

| Task | `PRODUCT_SPEC.md` | `ARCHITECTURE.md` |
|------|-------------------|-------------------|
| Habits / daily quests | §8 | §4.8, §3.2 (habits tables) |
| Tasks / missions | §8 | §4.8 |
| Pomodoro / timer reliability | §9 | §5 |
| Stats / goals in UI | §11 | §4.9, §4.3 |
| Radar / scores | §7, §6 | §4.4, §4.5 |
| XP / profile | §12 | §4.7 |
| Notifications | (product §9 timer context) | §6 |
| Blocking | §10 | §7 |
| Visual / tokens | §4 | §10, `src/ui/theme/tokens.ts` |
| Implementation gaps | — | §11 |
| New migration | — | §3.3 (additive only) |

## Commands

```bash
npm run check                    # tsc + lint + jest (required before done)
npm test -- path/to/test.ts      # targeted tests
npx expo install <package>       # Expo/native deps only
```

Expo docs (SDK 58): https://docs.expo.dev/versions/v58.0.0/

## Agent discipline (saves tokens)

- Search (`Grep`) for symbols before reading whole files.
- Do not read `PRODUCT_SPEC.md` / `ARCHITECTURE.md` end-to-end; use the tables above.
- No browser, canvas, or extra docs unless the user asks.
- Minimal diff; no README/architecture edits unless requested.

Non-negotiable rules live in `.cursor/rules/tatakae.mdc` (always applied).
