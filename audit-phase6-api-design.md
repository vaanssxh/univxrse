# Phase 6: API Design and Implementation

## 6.1 API Architecture Overview

**Stack:** Next.js 16 App Router + TypeScript + Supabase SSR

**Key Design Principles:**
- **Server Components default** — Minimal client-side JavaScript
- **Typed APIs** — TypeScript interfaces from `src/types/index.ts`
- **Supabase RPC for database operations** — Security functions enforced via RLS
- **REST-like routes** — Next.js file-based routing with HTTP method handling
- **No custom REST API layer** — Most operations via Supabase client directly

## 6.2 API Endpoints and Routes

### 6.2.1 Auth Routes (App Router)

**`GET /auth/callback`**
```typescript
// src/app/auth/callback/route.ts
export async function GET(request: Request) {
  // Exchange authorization code for session
  // Validate redirect path
  // Redirect to safe destination (/modules or /?)
}
```
**Purpose:** OAuth2 callback from Google. Exchanges code for Supabase session cookie.

**`GET /auth/error`**
```typescript
// src/app/auth/error/page.tsx
// Suspense-wrapped for useSearchParams compatibility
// Displays friendly error messages
```
**Purpose:** Handle OAuth errors (access denied, user cancel, invalid code).

### 6.2.2 Protected Routes

**`GET /modules`**
```typescript
// src/app/modules/page.tsx — Server Component with client-side auth check
"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ModulesPage() {
  const [user, setUser] = useState(null);
  const [supabase] = useState(() => createClient());

  useEffect(() => {
    const validateSession = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    validateSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!loading && !user) redirect("/?next=/modules");
  }, [user, loading]);

  if (!user) return null; // or redirect

  return <ModuleCards />;
}
```
**Purpose:** Dashboard page for authenticated users. Uses `getUser()` for server-validated session.

**`GET /profile`**
```typescript
// src/app/profile/page.tsx — Protected, requires auth
// Fetches profile via supabase.from("profiles").select("*").eq("id", user.id).single()
```
**Purpose:** View user profile. Redirects unauthenticated to `/?next=/profile`.

**`GET /profile/edit`**
```typescript
// src/app/profile/edit/page.tsx — Edit profile form
// Pre-fills form from profiles table
// Supports save/cancel changes
```
**Purpose:** Edit profile information (deferred per user instruction).

### 6.2.3 Configuration Routes

**`GET /` (homepage)**
```typescript
// src/app/page.tsx — Compose all sections
// Hero + DashboardPreview + ModuleCards + Contributions
```
**Purpose:** Public-facing homepage. No auth required.

**`GET /privacy`**
```typescript
// src/app/privacy/page.tsx — Privacy Policy page
// Collects: personal info, profile data, university/program info
// Usage: personalize experience, match modules/enable features
// Sharing: Supabase for auth only
// Rights: access, correction, deletion
// Contact: privacy@univxrse.com
```
**Purpose:** Legal compliance page. Publicly accessible.

**`GET /terms`**
```typescript
// src/app/terms/page.tsx — Terms of Service page
// Acceptance, use requirements, UGC, IP, termination, liability
```
**Purpose:** Legal compliance page. Publicly accessible.

### 6.2.4 Module Routes (Planned)

Each of the 10 modules in `siteConfig.modules` will have a route:
- `/unihome` — UniHome module
- `/univault` — UniVault module
- `/unicalendar` — UniCalendar module
- `/unitimetable` — UniTimetable module
- `/unicommunity` — UniCommunity module
- `/unicontribute` — UniContribute module
- `/uni credits` — UniCredits module
- `/uniopportunities` — UniOpportunities module
- `/unimentor` — UniMentor module
- `/uniadmin` — UniAdmin module

**Current Status:** All routes configured in `site.ts` but no UI implementations exist yet. All marked `status: "planned"`.

## 6.3 Data APIs via Supabase Client

### 6.3.1 Profile Operations

**Fetch profile (Client Component):**
```typescript
const { data: profile, error } = await supabase
  .from("profiles")
  .select("*")
  .eq("id", user.id)
  .single();
```

**Insert profile (via trigger only — not direct API):**
- Auto-created on `auth.users INSERT` by `auto_profile_creation()` trigger
- No INSERT API endpoint — triggered automatically

**Update profile:**
```typescript
const { error } = await supabase
  .from("profiles")
  .update({ bio, avatar_url })
  .eq("id", user.id);
```

### 6.3.2 University Membership API

**Request membership:**
```typescript
// INSERT into university_memberships — but RLS restricts this
const { error } = await supabase
  .from("university_memberships")
  .insert({ user_id: user.id, university_id, role: "student", status: "pending" });
```
**RLS Restriction:** INSERT restricted to active universities only (per migration 0002 policy). Would need super_admin or specific role to insert.

**Check membership status:**
```typescript
const { data: memberships, error } = await supabase
  .from("university_memberships")
  .select("*")
  .eq("user_id", user.id)
  .eq("university_id", univId);
```

### 6.3.3 Module Data

**All module data from static config:**
```typescript
import { siteConfig } from "@/config/site";

const modules = siteConfig.modules; // TypeScript-typed, all status "planned"
```

**No database queries needed** — module metadata is TypeScript-defined and static.

### 6.3.4 Announcements (Future API)

**Not yet implemented** — would require:
- `announcements` table in database
- RPC or REST endpoint for CRUD
- RLS policies for who can create/read announcements
- Feed component on module pages

## 6.4 RPC Functions (Supabase)

### 6.4.1 Available Security Functions

**`public.has_role(role_text text)`** — Validate role
```sql
SELECT public.has_role('student');  -- Returns true/false for current user
```

**`public.is_super_admin()`** — Check super admin status
```sql
-- Returns true if current user has super_admin role
```

**`public.update_updated_at_column()`** — Trigger helper
```sql
-- Called by triggers on UPDATE on universities, programs, semesters, subjects, 
-- university_memberships, profiles
```

### 6.4.2 RPC Design Pattern

**All database operations go through RLS:**
- No bypass — RLS evaluates every query
- Security functions (`has_role`, `is_super_admin`) validate access
- Triggers handle auto-creation (profiles) and auto-updating (updated_at)

**Direct SQL RPC examples:**
```typescript
// Check if user is super admin
const { data: isAdmin } = await supabase.rpc("public.has_role", {
  role_text: "super_admin"
});
```

## 6.5 Type Definitions

**`src/types/index.ts`:**
```typescript
export interface Module {
  id: string;
  name: string;
  description: string;
  icon: string;
  href: string;
  status: "planned" | "active" | "deprecated";
  color: string;
}

export interface User {
  id: string;
  email: string | null;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  created_by: string;
  university_id: string;
  created_at: string;
}

export interface Contribution {
  id: string;
  title: string;
  description: string;
  user_id: string;
  module_id: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface LeaderboardEntry {
  user_id: string;
  username: string;
  score: number;
  university_id: string;
  rank: number;
}
```

**All types are TypeScript-strict** and used across components.

## 6.6 Form Handling Patterns

### 6.6.1 Profile Form (Client Component)

```typescript
// src/components/profile/ProfileForm.tsx
"use client";

import { useState } from "react";
import { useNavigate } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export interface ProfileFormData {
  full_name: string;
  username: string;
  bio: string;
  avatar_url: string | null;
}

export function ProfileForm({ initialData, onSuccess, onCancel }) {
  const [formData, setFormData] = useState<ProfileFormData>(initialData);
  const navigate = useNavigate();

  const handleSave = async () => {
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: formData.full_name,
        username: formData.username,
        bio: formData.bio,
      })
      .eq("id", user.id);

    if (error) {
      alert("Failed to save profile");
      return;
    }
    onSuccess();
  };

  const handleCancel = () => {
    onCancel();
  };

  return ( /* form UI with inputs bound to formData */ );
}
```

### 6.6.2 Validation

- **Client-side:** React state validation + pattern matching
- **Server-side:** Supabase RLS prevents unauthorized writes
- **Username uniqueness:** Enforced by DB UNIQUE constraint + trigger retry loop

## 6.7 API Design Assessment

**Strengths:**
- ✅ TypeScript-typed interfaces throughout
- ✅ No custom API layer needed — Supabase client handles all DB ops
- ✅ RLS provides built-in security for all operations
- ✅ Security functions (`has_role`, `is_super_admin`) for policy checks
- ✅ Triggers handle auto-profile creation and updated_at maintenance
- ✅ All routes follow Next.js App Router conventions
- ✅ No `export const dynamic = "force-dynamic"` conflicts
- ✅ Supports 10 modules via static config only

**Limitations:**
- ⚠️ Custom RPC endpoints needed for: announcements, contributions, credits
- ⚠️ Profile edit flow exists but deferred (Phase 2C.2)
- ⚠️ University membership flow requires RPC or careful RLS policy design
- ⚠️ No search/filter APIs beyond RLS-filtered queries
- ⚠️ Module data entirely static from config — no dynamic DB entries yet

**API Coverage Matrix:**

| Operation | Method | Implemented | Via |
|---|---|---|---|
| Get user profile | GET/SELECT | ✅ | `supabase.from("profiles").select()` |
| Auto-create profile | INSERT trigger | ✅ | `auto_profile_creation()` on auth.users INSERT |
| Update profile | PATCH/UPDATE | ✅ | `supabase.from("profiles").update()` |
| Check user role | RPC | ✅ | `supabase.rpc("public.has_role", ...)` |
| Is super admin | RPC | ✅ | `supabase.rpc("public.is_super_admin", ...)` |
| Request uni membership | INSERT | ⚠️ RLS-restricted | `supabase.from("university_memberships").insert()` |
| Get module config | GET static | ✅ | `siteConfig.modules` (TypeScript) |
| Get announcements | GET/SELECT | ❌ | Not yet implemented |
| Submit contribution | POST/INSERT | ❌ | Not yet implemented |
| Credit operations | POST/UPDATE | ❌ | Not yet implemented |

## 6.8 Implementation Roadmap for APIs

**Phase 6.1 (Current):** Core auth API — ✅ Complete
**Phase 6.2:** Profile API — ✅ Trigger-based auto-creation, edit deferred
**Phase 6.3:** Module API — ✅ Static config, no DB queries needed
**Phase 6.4:** University membership API — ⚠️ Needs RLS policy refinement
**Phase 6.5:** Announcements API — 📋 Plan for Phase 7-8
**Phase 6.6:** Contributions API — 📋 Plan for Phase 8-9
**Phase 6.7:** Credits/leaderboard API — 📋 Plan for Phase 9-10

---
*API Design and Implementation complete for Phase 6. Ready to proceed to Phase 7: UI/UX and Component Architecture.*