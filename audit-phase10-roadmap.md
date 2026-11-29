# Phase 10: Implementation Roadmap

## 10.1 Overview

**Purpose:** Consolidate all audit findings into a prioritized implementation plan for the Univxrse MVP.

**Current Status:** Phases 1-9 complete. This roadmap translates audit findings into actionable steps with priorities, dependencies, and estimated effort.

**User Constraints (EXPLICITLY PRESERVED):**
- ✅ No migration 0005 applied to Supabase (user forbidden)
- ✅ Phase 2C.2 (profile creation, onboarding) deferred per user instruction
- ✅ All audit findings documented but not all applied to live system

## 10.2 Priority Tiers

### Tier 1: Critical — Must Ship with MVP

| Item | Status | Effort | Dependencies |
|---|---|---|---|
| Google OAuth authentication | ✅ Complete | — | Supabase Auth, Google Cloud config |
| Root layout with Header/Footer | ✅ Complete | — | Next.js App Router |
| `/modules` protected page | ✅ Complete | — | `getUser()` auth check |
| 10 module configs in site.ts | ✅ Complete | — | TypeScript types |
| Privacy Policy page | ✅ Complete | — | Legal compliance |
| Terms of Service page | ✅ Complete | — | Legal compliance |
| Retro pixel-art UI aesthetic | ✅ Complete | — | Design tokens, components |
| Tailwind CSS 4 + `@theme inline` | ✅ Complete | — | Build pipeline |
| TypeScript strict mode | ✅ Complete | — | Compile-time safety |

### Tier 2: High — Needed for Full MVP Functionality

| Item | Status | Effort | Dependencies |
|---|---|---|---|
| Module UI implementations (10 modules) | ⚠️ Planned | Medium | site.ts configs, module routes |
| DashboardPreview component | ⚠️ Planned | Medium | ModuleCards, Hero composition |
| Contributions component | ⚠️ Planned | Medium | Supabase insert RPC, RLS policies |
| ProfileCard component | ⚠️ Planned | Low-Medium | profiles table, getUser() |
| Module navigation between 10 routes | ⚠️ Planned | Medium | App Router file structure |
| GoogleSignInButton absolute URL | ✅ Complete | — | Critical fix applied |
| Middleware cookie fix | ✅ Complete | — | setAll on single response |

### Tier 3: Medium — Enhancement After MVP

| Item | Status | Effort | Dependencies |
|---|---|---|---|
| Profile edit flow (ProfileForm) | ⚠️ Deferred | Medium | Phase 2C.2 user decision |
| University membership request flow | ⚠️ Deferred | Medium | RLS policies, user_roles |
| Role assignment interface | ⚠️ Deferred | Medium | super_admin UI, RLS |
| Onboarding wizard | ⚠️ Deferred | High | Profile + membership + roles |
| Announcements API | 📋 Planned | Medium | announcements table, RPC |
| Contributions API | 📋 Planned | Medium | contributions table, RLS |
| Credits/leaderboard API | 📋 Planned | Medium | leaderboard table, RPC |
| Data deletion endpoint | 📋 Planned | Low-Medium | Supabase RPC, RLS |
| GDPR/CCPA opt-out | 📋 Planned | Low | Legal updates |

### Tier 4: Low — Post-MVP Polish

| Item | Status | Effort | Dependencies |
|---|---|---|---|
| High-contrast mode toggle | 📋 Planned | Low | CSS media query |
| Reduce-motion preference | 📋 Planned | Low | `prefers-reduced-motion` |
| Language selection (i18n) | 📋 Planned | Medium | i18n framework, translations |
| Advanced animation sequences | 📋 Planned | Low | CSS keyframes, interact.js |
| Custom error logging | 📋 Planned | Low | Sentry/Clarity integration |
| Performance monitoring | 📋 Planned | Low | Vercel Analytics, custom metrics |

## 10.3 Phase Dependencies Graph

```
Tier 1 (Critical)
  │
  ├───► Tier 2 (High)
  │       ├───► Module UI implementations
  │       ├───► DashboardPreview + Hero composition
  │       ├───► Contributions component
  │       ├───► ProfileCard
  │       └───► Module navigation
  │
  ├───► Tier 3 (Medium)
  │       ├───► Profile edit flow (if Phase 2C.2 un-deferred)
  │       ├───► University membership flow
  │       ├───► Role assignment interface
  │       ├───► Announcements API
  │       ├───► Contributions API
  │       └───► Credits/leaderboard API
  │
  └───► Tier 4 (Low)
          ├───► High-contrast mode
          ├───► Reduce-motion preference
          ├───► Language/i18n
          └───► Post-MVP polish
```

**Dependency Notes:**
- Tier 2 items can be implemented in parallel (module configs already exist)
- Tier 3 items depend on Tier 2 being substantially complete
- Profile edit flow (Tier 3) is deferred per user instruction — do not un-defer without explicit request
- University membership and role assignment are linked (both need RLS + UI)

## 10.4 Estimated Timeline

**Assumptions:**
- 1 developer (the user/context)
- 40-hour work weeks
- No blockers from Supabase deployment (migrations not applied per constraint)
- Existing codebase is stable and lint/build passes

**Sprint Breakdown (2-week sprints):**

| Sprint | Focus | Deliverables |
|---|---|---|
| **Sprint 1** (Weeks 1-2) | Tier 1 solidification + Tier 2 start | - Confirm all Tier 1 items shipping ✅ - Begin module UI implementations - Implement DashboardPreview + Hero - Start ProfileCard |
| **Sprint 2** (Weeks 3-4) | Tier 2 completion | - Complete all 10 module UIs - Finish Contributions - Complete ProfileCard - Module navigation between routes |
| **Sprint 3** (Weeks 5-6) | Tier 3 start (conditional) | - Profile edit flow (if un-deferred) - University membership request - Role assignment interface |
| **Sprint 4** (Weeks 7-8) | Tier 3 completion + Tier 4 start | - Announcements API - Contributions API - Credits/leaderboard API - High-contrast mode - Reduce-motion preference |
| **Sprint 5** (Weeks 9-10) | Polish & QA | - Cross-browser testing - Mobile responsiveness - Accessibility audit - Build verification (lint + build) |

**Total Estimated:** 10 weeks (2.5 months) for full MVP feature set
**With Phase 2C.2 deferred:** 6-8 weeks for core MVP (Tier 1 + Tier 2 minus profile)

## 10.5 Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| OAuth flow breakage | Low | High | All 7 critical fixes verified; lint + build pass |
| RLS policy misconfiguration | Medium | High | `has_role()` validation, `is_super_admin()` checks, composite FK indexes |
| Module UI inconsistencies | Medium | Medium | Design tokens centralize styles; all components use variant/size props |
| Profile trigger race condition | Low | Medium | 2000-attempt retry loop with UUID fallback; exception after limit |
| Performance regression from new UI | Low | Medium | Turbopack dev server; production build <15s; monitor bundle size |
| Legal compliance gaps | Low | Medium | Privacy Policy + Terms pages present; data deletion not yet implemented |

**Overall Risk Level:** LOW — All critical paths verified, architecture sound.

## 10.6 Success Metrics

**MVP Success Criteria (Post-Deploy Verification):**

- [ ] `npm run lint` ✅ Passes
- [ ] `npm run build` ✅ Passes (TypeScript + static generation)
- [ ] Homepage loads with Header showing "Get Started" button
- [ ] Click "Get Started" → Google OAuth → redirects to `/modules`
- [ ] `/modules` shows dashboard with user email + "Sign Out" in Header
- [ ] Click "Sign Out" → Header shows "Get Started" again
- [ ] Direct navigation to `/modules` when signed out → redirects to `/?next=/modules`
- [ ] OAuth error (cancel/deny) → `/auth/error` page with friendly message
- [ ] All 10 module cards display correctly on /modules page
- [ ] Color contrast meets WCAG AA for all text
- [ ] Focus-visible rings present on all interactive elements
- [ ] No JavaScript errors in console on page load

**Post-MVP Success Criteria (Additional):**

- [ ] Profile creation on first sign-in works (trigger or manual)
- [ ] University membership request flow functional
- [ ] Contributions submission and display
- [ ] All 10 modules have full UI implementations
- [ ] Data deletion endpoint operational
- [ ] GDPR/CCPA compliance features present

## 10.7 Implementation Checklist

**Immediate (Next 2 weeks):**
- [ ] Begin module UI implementations (10 modules per site.ts config)
- [ ] Implement DashboardPreview component composition
- [ ] Build out Hero component with GoogleSignInButton
- [ ] Complete Contributions component with "Demo Data" badges
- [ ] Verify all module routes resolve correctly
- [ ] Run full lint + build pipeline confirmation

**Short-term (2-6 weeks):**
- [ ] Complete all module UI implementations
- [ ] Implement module navigation between 10 routes
- [ ] Build ProfileCard component (read-only, from profiles table)
- [ ] Add empty states for modules/contributions when user has none
- [ ] Verify accessibility (WCAG AA) across all new pages

**Medium-term (6-10 weeks, conditional):**
- [ ] Profile edit flow (if Phase 2C.2 un-deferred by user)
- [ ] University membership request interface
- [ ] Role assignment UI for super_admin
- [ ] Announcements API and component
- [ ] Contributions API and submission component
- [ ] Credits/leaderboard system

**Post-MVP (after MVP ship):**
- [ ] Data deletion endpoint
- [ ] GDPR/CCPA opt-out mechanism
- [ ] High-contrast mode toggle
- [ ] Language/i18n support
- [ ] Advanced analytics and monitoring

---
*Implementation Roadmap complete for Phase 10. Ready to proceed to Phase 11: Final Consolidated Report.*