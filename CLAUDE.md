# RIZQ App - Development Guide

This document contains conventions and patterns that Claude should follow when working on this codebase.

## Project Overview

RIZQ is a gamified Islamic dua (supplication) practice and habit-tracking app. Users practice authentic duas, build daily routines through "Journeys," earn XP, level up, and track streaks. The app features a warm, luxury Islamic aesthetic with smooth animations.

**Platforms:**
- **Web App**: React 18 + TypeScript + Vite
- **iOS App**: Swift 5.9 + SwiftUI + The Composable Architecture (TCA)

### Core Features
- **Landing Page**: Public marketing page with feature showcase for unauthenticated users
- **Dua Practice**: Practice duas with Arabic text, transliteration, translation, and repetition counter
- **Journeys**: Pre-built themed dua collections (e.g., "Morning Adhkar", "Rizq Path") users subscribe to
- **Daily Adkhar**: Habit system with morning/anytime/evening time slots
- **Quick Practice**: Bottom sheet for rapid dua practice without leaving the current page
- **Gamification**: XP, levels, streaks, and celebratory animations
- **Authentication**: Social login (Google, GitHub) via Firebase Authentication
- **Admin Panel**: Full CRUD management for duas, journeys, categories, collections, and users
- **iOS Widget**: Home screen widget for daily reminders (iOS only)

## Tech Stack

### Web App

| Layer | Technology | Notes |
|-------|------------|-------|
| Frontend | React 18 + TypeScript + Vite | SWC for fast builds |
| Styling | Tailwind CSS + shadcn/ui | Warm Islamic color palette |
| Animations | Framer Motion | Rich micro-interactions |
| State (Server) | TanStack React Query v5 | Data fetching and caching |
| State (Client) | React Context + localStorage | Auth state, habit completions |
| Database | Firebase Firestore | Web SDK, offline cache; same project as iOS |
| Auth | Firebase Authentication | Google, GitHub, email and password |
| Testing | Playwright | E2E tests |

### iOS App

| Layer | Technology | Notes |
|-------|------------|-------|
| Language | Swift 5.9 | iOS 17+ |
| UI | SwiftUI | Declarative UI |
| Architecture | TCA (Composable Architecture) 1.17 | Unidirectional data flow |
| Database | Firebase Firestore | Real-time sync, offline support |
| Auth | Firebase Auth + Google Sign-In | Social OAuth |
| Images | Nuke 12.8 | Image loading and caching |
| Testing | XCTest + swift-snapshot-testing | Unit + snapshot tests |
| Build | XcodeGen + Fastlane | CI/CD automation |

### Database Strategy

Web and iOS use one Firebase project (`rizq-app-c6468`). There is no Neon or PostgreSQL code in this repo.

**Content Data (duas, journeys, categories):**
- **Web and iOS**: Firebase Firestore, read-only for clients
- **Seeding**: `scripts/seed-firestore.cjs` is the one source of content truth. It syncs content to Firestore.

**User Data (profiles, activity, progress):**
- **Web and iOS**: Firebase Firestore `user_profiles`, `user_activity`, `user_progress` collections

## Project Structure

### Web App (`src/`)

```
src/
├── components/
│   ├── ui/              # shadcn/ui primitives (don't modify)
│   ├── admin/           # Admin panel components (layout, forms, dialogs)
│   ├── animations/      # Celebration, ripple, checkmark, counter, sparkles
│   ├── dua/             # Dua-specific components (DuaContextView, PracticeContextTabs)
│   ├── habits/          # Habit feature (TodaysHabits, HabitsSummaryCard, QuickPracticeSheet)
│   ├── illustrations/   # Custom SVG illustrations (DawnIllustration)
│   ├── journeys/        # Journey feature (JourneyList, JourneyCard, JourneyPreview)
│   ├── AdminRoute.tsx       # Admin-only route protection
│   ├── ProtectedRoute.tsx   # Auth-required route protection
│   └── WelcomeModal.tsx     # New user onboarding modal
├── pages/
│   ├── admin/               # Admin panel pages
│   │   ├── AdminDashboardPage.tsx    # Admin overview with stats
│   │   ├── DuasManagerPage.tsx       # CRUD for duas
│   │   ├── JourneysManagerPage.tsx   # CRUD for journeys
│   │   ├── JourneyDuasManagerPage.tsx # Manage duas within a journey
│   │   ├── CategoriesManagerPage.tsx # CRUD for categories
│   │   ├── CollectionsManagerPage.tsx # CRUD for collections
│   │   └── UsersManagerPage.tsx      # User management
│   ├── LandingPage.tsx      # Public marketing/welcome page
│   ├── HomePage.tsx         # Dashboard with stats, streak, habits summary
│   ├── LibraryPage.tsx      # Browse all duas
│   ├── DailyAdkharPage.tsx  # Today's habits by time slot
│   ├── PracticePage.tsx     # Dua practice with counter
│   ├── JourneysPage.tsx     # Journey selection
│   ├── JourneyDetailPage.tsx # Single journey view
│   ├── SettingsPage.tsx     # Profile, linked accounts
│   ├── SignInPage.tsx       # Social + email login
│   ├── SignUpPage.tsx       # Registration
│   ├── PrivacyPage.tsx      # Public /privacy (draft text, owner must review)
│   └── TermsPage.tsx        # Public /terms (draft text, owner must review)
├── hooks/
│   ├── admin/               # Admin-specific hooks
│   │   ├── useAdminDuas.ts      # CRUD operations for duas
│   │   ├── useAdminJourneys.ts  # CRUD + journey-dua assignment operations
│   │   ├── useAdminCategories.ts # CRUD operations for categories
│   │   ├── useAdminCollections.ts # CRUD operations for collections
│   │   └── useAdminUsers.ts     # User management operations
│   ├── useDuas.ts           # Fetch duas from DB
│   ├── useJourneys.ts       # Fetch journeys and journey duas
│   ├── useUserHabits.ts     # Habit state (localStorage + journeys)
│   ├── useUserData.ts       # Legacy localStorage profile hooks
│   └── useActivity.ts       # Daily activity + per-dua progress (Firestore)
├── contexts/
│   └── AuthContext.tsx      # Auth state, profile, XP, streak management
├── lib/
│   ├── firebase.ts          # Firebase Web SDK init (Auth + Firestore, emulators)
│   └── utils.ts             # cn() utility
├── types/
│   ├── admin.ts             # Admin CRUD types (AdminDua, AdminJourney, etc.)
│   ├── dua.ts               # Dua, DuaContext, DuaCategory types
│   └── habit.ts             # Journey, UserHabit, TimeSlot types
├── data/
│   └── duaLibrary.ts        # Fallback/demo dua data
└── App.tsx                  # Router + providers
```

### iOS App (`RIZQ-iOS/`)

```
RIZQ-iOS/
├── RIZQ/                        # Main app target
│   ├── App/
│   │   ├── RIZQApp.swift            # App entry point + Firebase config
│   │   ├── AppFeature.swift         # Root TCA reducer
│   │   └── AppView.swift            # Root view with tab navigation
│   ├── Features/                    # TCA feature modules
│   │   ├── Adkhar/                  # Daily habits
│   │   ├── Auth/                    # Firebase Authentication
│   │   ├── Home/                    # Dashboard
│   │   ├── Journeys/                # Journey browsing & detail
│   │   ├── Library/                 # Dua library with search/filter
│   │   ├── Practice/                # Dua practice with counter
│   │   ├── Settings/                # User settings
│   │   └── Admin/                   # Admin panel
│   ├── Views/Components/            # Reusable SwiftUI components
│   │   ├── Animations/              # Celebration, ripple, sparkles
│   │   ├── GamificationViews/       # XP, level, streak badges
│   │   ├── HabitViews/              # Habit cards, progress bars
│   │   ├── HomeViews/               # Dashboard components (quote, progress, achievements)
│   │   ├── JourneyViews/            # Journey cards, headers
│   │   └── DuaViews/                # Dua cards, list items
│   ├── Dependencies/                # TCA dependency clients
│   └── Resources/                   # GoogleService-Info.plist, fonts
├── RIZQKit/                     # Shared framework
│   ├── Models/                      # Domain models (Dua, Journey, User, Achievement, IslamicQuote, MotivationState)
│   ├── Design/                      # Colors, Typography, Spacing
│   └── Services/
│       ├── API/                     # SampleData.swift (preview and fallback data)
│       ├── Auth/                    # FirebaseAuthService
│       ├── Firebase/                # FirestoreContentService, FirebaseUserService
│       └── Persistence/             # HabitStorage, CacheService
├── RIZQTests/                   # Unit tests
├── RIZQSnapshotTests/           # Snapshot tests
├── RIZQWidget/                  # Home screen widget
├── fastlane/                    # Build automation
├── docs/                        # Implementation docs
└── project.yml                  # XcodeGen spec
```

## Code Conventions

### Naming

| Type | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `DuaCard.tsx` |
| Hooks | camelCase with `use` | `useDuas.ts` |
| Types | PascalCase interfaces | `interface Dua` |
| Firestore collections | snake_case plural | `user_profiles` |
| Firestore fields | camelCase | `createdAt` |
| Constants | UPPER_SNAKE | `HABITS_KEY` |
| localStorage keys | snake_case with prefix | `rizq_user_habits` |

### Component Pattern

```typescript
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface MyComponentProps {
  // Props interface
}

export function MyComponent({ prop }: MyComponentProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("base-classes", conditionalClass && "conditional")}
    >
      {/* Content */}
    </motion.div>
  );
}
```

### Hook Pattern (Data Fetching)

```typescript
import { useQuery } from '@tanstack/react-query';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { getDb } from '@/lib/firebase';

// Firestore document shape (camelCase, every field optional)
interface FsMyDoc {
  id?: number;
  titleEn?: string;
}

function mapFsToFrontend(docId: string, data: FsMyDoc): FrontendType {
  return {
    id: String(typeof data.id === 'number' ? data.id : Number(docId)),
    title: data.titleEn ?? '',
  };
}

export function useMyData() {
  return useQuery({
    queryKey: ['my-data'],
    queryFn: async () => {
      const snap = await getDocs(query(collection(getDb(), 'my_collection'), orderBy('id')));
      return snap.docs.map((d) => mapFsToFrontend(d.id, d.data() as FsMyDoc));
    },
  });
}
```

### Firestore Write Patterns

```typescript
import { arrayUnion, doc, increment, setDoc } from 'firebase/firestore';

// Merge-write for user data (see src/hooks/useActivity.ts)
await setDoc(
  doc(getDb(), 'user_activity', userId, 'dates', date),
  { duasCompleted: arrayUnion(duaId), xpEarned: increment(xp) },
  { merge: true }
);
```

## Database Schema

### Firebase Firestore Collections (Web and iOS)

| Collection | Purpose | Key Fields |
|------------|---------|------------|
| `duas` | Main dua content | `id`, `categoryId`, `titleEn`, `arabicText`, `transliteration`, `translationEn`, `source`, `repetitions`, `bestTime`, `difficulty`, `rizqBenefit`, `propheticContext`, `xpValue` |
| `categories` | Dua categories | `id`, `name`, `slug`, `description` |
| `collections` | Content tiers | `id`, `name`, `slug`, `isPremium` |
| `journeys` | Themed collections | `id`, `name`, `slug`, `description`, `emoji`, `estimatedMinutes`, `dailyXp`, `isPremium`, `isFeatured`, `sortOrder` |
| `journey_duas` | Journey-dua mapping | `journeyId`, `duaId`, `timeSlot`, `sortOrder` |
| `user_profiles/{userId}` | User stats | `displayName`, `streak`, `totalXp`, `level`, `lastActiveDate` |
| `user_activity/{userId}/dates/{date}` | Daily tracking | `duasCompleted[]`, `xpEarned` |
| `user_progress/{userId}/duas/{duaId}` | Per-dua progress | `completedCount`, `lastCompleted` |

**Firestore Field Naming**: Uses camelCase.

**Content trust fields on `duas`**: `sourceReference` (a list of `{ book, number }`, or `null` when `source` gives no exact number) and `reviewStatus` (`"unreviewed"` or `"reviewed"`). Never guess a hadith number. A journey's `dailyXp` must equal the sum of `xpValue` of its duas.

### Firestore Security Rules

Content collections (`duas`, `journeys`, `categories`, `collections`) are **publicly readable** but **write-restricted** to Admin SDK only. User data collections use owner-based access control:

```javascript
match /user_profiles/{userId} {
  allow read, write: if request.auth.uid == userId;
}
```

### Time Slots
Values: `"morning"` | `"anytime"` | `"evening"` (matches Islamic prayer structure)

### Category Slugs
Values: `"morning"` | `"evening"` | `"rizq"` | `"gratitude"` | `"foundation"`

## Design System

### Color Palette (CSS Variables)

```css
/* Light Theme */
--background: 38 35% 96%;      /* Warm Cream #F5EFE7 */
--foreground: 24 40% 18%;      /* Deep Charcoal */
--primary: 30 52% 56%;         /* Warm Sand #D4A574 */
--accent: 24 50% 30%;          /* Deep Mocha #6B4423 */
--secondary: 36 30% 91%;       /* Soft Sand */
--muted: 35 18% 88%;           /* Warm Gray */
--success: 158 35% 42%;        /* Muted Teal */
--card: 40 45% 98%;            /* Warm White */

/* Custom Tokens */
--xp-bar: 30 52% 56%;          /* Primary sand */
--streak-glow: 38 75% 58%;     /* Bright gold */
--level-badge: 24 50% 30%;     /* Mocha */
```

### Named Color Utilities
```typescript
// Direct color classes available in tailwind.config.ts
sand: { warm: '#D4A574', light: '#E6C79C', deep: '#A67C52' }
mocha: { DEFAULT: '#6B4423', deep: '#2C2416' }
cream: { DEFAULT: '#F5EFE7', warm: '#FFFCF7' }
gold: { soft: '#E6C79C', bright: '#FFEBB3' }
teal: { muted: '#5B8A8A', success: '#6B9B7C' }
```

### Typography
```css
font-sans: 'Crimson Pro'     /* Body text - elegant serif */
font-display: 'Playfair Display'  /* Headings - luxury feel */
font-arabic: 'Amiri'         /* Arabic text */
font-mono: 'JetBrains Mono'  /* Numbers, counters */
```

### Border Radius
- `rounded-islamic` (20px) - Cards, major containers
- `rounded-btn` (16px) - Buttons
- `rounded-lg` (12px) - Default

### Shadows
```css
shadow-soft        /* Subtle elevation */
shadow-elevated    /* Card hover state */
shadow-glow-primary /* Primary button glow */
shadow-glow-streak /* Streak badge glow */
shadow-inner-glow  /* Input inner glow */
```

### Animation Pattern

```typescript
// Container with staggered children
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1, y: 0,
    transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] },
  },
};

// Usage
<motion.div variants={containerVariants} initial="hidden" animate="visible">
  <motion.div variants={itemVariants}>Item 1</motion.div>
  <motion.div variants={itemVariants}>Item 2</motion.div>
</motion.div>
```

### Interactive States

```typescript
// Card hover
<motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>

// Button
<motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
```

### Available Animation Components

| Component | Purpose |
|-----------|---------|
| `CelebrationParticles` | Floating particles on completion |
| `CelebrationOverlay` | Full-screen celebration |
| `MiniCelebration` | Smaller inline celebration |
| `RippleEffect` | Tap ripple feedback |
| `AnimatedCheckmark` | Completion checkmark with draw animation |
| `AnimatedCounter` | Number counting animation |
| `NumberPop` | XP pop animation |
| `Sparkles` | Decorative sparkle effects |

### Gamification Components

| Component | Purpose |
|-----------|---------|
| `StreakBadge` | Flame icon with streak count, animated glow |
| `LevelBadge` | Star + level number |
| `XpProgressBar` | Linear XP progress with shimmer |
| `CircularXpProgress` | Circular SVG progress ring |
| `XpEarnedBadge` | "+X XP" animated badge |

### Habit Components

| Component | Purpose |
|-----------|---------|
| `TodaysHabits` | List of habits for current day |
| `HabitItem` | Single habit row with completion toggle |
| `HabitsSummaryCard` | Dashboard summary of habit progress |
| `HabitTimeSlotSection` | Grouped habits by morning/anytime/evening |
| `HabitProgressBar` | Visual progress indicator |
| `QuickPracticeSheet` | Bottom sheet for practicing dua without navigation |
| `AddToAdkharSheet` | Sheet to add a dua to daily habits |
| `EmptyHabitsState` | Empty state when no habits configured |

### Journey Components

| Component | Purpose |
|-----------|---------|
| `JourneyList` | Grid of available journeys |
| `JourneyCard` | Single journey card with subscribe action |
| `JourneyPreview` | Detailed journey preview with dua list |
| `JourneyIcon` | Emoji-based journey icon |

## Key Files Reference

### Web App

| Purpose | File |
|---------|------|
| Router + Providers | `src/App.tsx` |
| Firebase Client (Auth + Firestore) | `src/lib/firebase.ts` |
| Auth Context | `src/contexts/AuthContext.tsx` |
| Dua Types | `src/types/dua.ts` |
| Habit Types | `src/types/habit.ts` |
| Admin Types | `src/types/admin.ts` |
| Admin Hooks Index | `src/hooks/admin/index.ts` |
| Admin Components Index | `src/components/admin/index.ts` |
| Design Tokens | `tailwind.config.ts` |
| CSS Variables | `src/index.css` |

### iOS App

| Purpose | File |
|---------|------|
| App Entry | `RIZQ-iOS/RIZQ/App/RIZQApp.swift` |
| Root Feature | `RIZQ-iOS/RIZQ/App/AppFeature.swift` |
| Root View | `RIZQ-iOS/RIZQ/App/AppView.swift` |
| Firestore Content Service | `RIZQ-iOS/RIZQKit/Services/Firebase/FirestoreContentService.swift` |
| Firebase User Service | `RIZQ-iOS/RIZQKit/Services/Firebase/FirebaseUserService.swift` |
| Firebase Auth Service | `RIZQ-iOS/RIZQKit/Services/Auth/FirebaseAuthService.swift` |
| Firestore User Client | `RIZQ-iOS/RIZQ/Dependencies/FirestoreUserClient.swift` |
| Firestore Content Client | `RIZQ-iOS/RIZQ/Dependencies/FirestoreContentClient.swift` |
| Models | `RIZQ-iOS/RIZQKit/Models/` |
| Design Tokens | `RIZQ-iOS/RIZQKit/Design/` |
| TCA Dependencies | `RIZQ-iOS/RIZQKit/Services/Dependencies.swift` |
| XcodeGen Spec | `RIZQ-iOS/project.yml` |
| Fastlane Config | `RIZQ-iOS/fastlane/Fastfile` |

### Firebase Configuration

| Purpose | File |
|---------|------|
| Firestore Rules | `firestore.rules` |
| Firestore Indexes | `firestore.indexes.json` |
| Firebase Config | `firebase.json` |
| Firebase Project | `.firebaserc` |
| iOS Firebase Config | `RIZQ-iOS/RIZQ/Resources/GoogleService-Info.plist` |
| Firestore Seeder | `scripts/seed-firestore.cjs` |

## Required Patterns

### Pages Must Have
- Bottom padding: `pb-24` (for nav bar)
- Loading state with `<Loader2 className="animate-spin" />`
- Empty state component when no data
- Framer Motion entry animation with `containerVariants`/`itemVariants`
- Background pattern: `<div className="fixed inset-0 islamic-pattern opacity-40 pointer-events-none" />`

### Protected Routes

```typescript
// Standard protected route (requires authentication)
<Route
  path="/my-page"
  element={
    <ProtectedRoute>
      <MyPage />
    </ProtectedRoute>
  }
/>

// Admin protected route (requires admin role)
<Route
  path="/admin/*"
  element={
    <AdminRoute>
      <AdminLayout />
    </AdminRoute>
  }
>
  <Route index element={<AdminDashboardPage />} />
  <Route path="duas" element={<DuasManagerPage />} />
</Route>
```

### Conditional Root Route

The root route (`/`) renders different content based on auth state:
```typescript
function RootRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <LoadingSpinner />;
  if (isAuthenticated) return <HomePage />;
  return <LandingPage />;
}
```

### Arabic Text

```typescript
<p
  className="font-arabic text-xl leading-[2.2]"
  dir="rtl"
>
  {arabicText}
</p>
```

### Category Badges
Use CSS classes: `badge-morning`, `badge-evening`, `badge-rizq`, `badge-gratitude`

### Time Slot Icons
```typescript
import { Sun, Clock, Moon } from "lucide-react";
// morning → Sun, anytime → Clock, evening → Moon
```

## State Management

### Auth State (AuthContext)
- `user`: Auth user from Firebase Authentication (id, email, name, image)
- `profile`: User profile from Firestore `user_profiles/{uid}` (streak, totalXp, level)
- `addXp(amount)`: Updates XP, level, streak, lastActiveDate on the device (no network; the outbox writes it)
- `refreshProfile()`: Re-fetches profile from Firestore
- A failed profile read keeps the user signed in with the device copy (`rizq_user_profile`)

### Completions (useActivity + src/lib/outbox.ts)
- `useDailyActivity().markDuaCompleted(duaId, xp)` is the ONE completion path. It pays XP once per dua per local day, saves to the outbox, and sends one batch 60 seconds after the last completion (at most 5 minutes after the first, and on tab hide).
- "Done today" = the 7-day activity query (`useWeekActivity`) + outbox items + the per-user local record.

### Habit State (useUserHabits)
Routine in Firestore (`user_routines/{uid}`, `src/lib/routines.ts`) through one React Query entry:
- `activeJourneyIds`: Array of subscribed journey IDs
- `customHabits`: User-added custom habits
- Today's ticks come from the shared activity, not a separate record
- Combines journey duas + custom habits into `todaysHabits`

### Local Storage Keys
- `rizq_user_routines_<uid>` - Routine cache (+ dirty flag); `rizq_routines_migrated_<uid>` - one-time upload done
- `rizq_user_habits` - Old routine (pre-sync). Uploaded once, then removed
- `rizq_sync_outbox` - Completion outbox, per uid
- `rizq_completed_today_<uid>` - Duas completed today on this device (XP-once guard)
- `rizq_cloud_paused_until` - Quota pause end (ms)
- `rizq_content_cache` - Newer content than the bundle; `rizq_content_checked_at` - last `meta/content` check
- `rizq_user_profile` - Last known profile (offline / quota fallback)
- `rizq_daily_activity` - Daily activity (legacy, unused)
- `rizq_welcome_shown` - Welcome modal flag
- `lastUsedProvider` - Last OAuth provider used

## Admin Panel

### Admin Architecture

The admin panel uses a nested route structure with `AdminLayout` providing sidebar navigation:

```typescript
// Admin routes are protected by AdminRoute (checks admin role)
<AdminRoute>
  <AdminLayout>    {/* Sidebar + header */}
    <Outlet />     {/* Child routes render here */}
  </AdminLayout>
</AdminRoute>
```

### Admin Components

| Component | Purpose |
|-----------|---------|
| `AdminLayout` | Main layout with sidebar navigation |
| `AdminHeader` | Top header with user info |
| `AdminSidebar` | Navigation sidebar with route links |
| `DuaFormDialog` | Create/edit dua form |
| `JourneyFormDialog` | Create/edit journey form |
| `ConfirmDialog` | Delete confirmation dialog |
| `SearchInput` | Reusable search input |
| `StatusBadges` | Premium/featured status badges |
| `TableSkeleton` | Loading skeleton for tables |

### Admin Routes

```typescript
<Route path="admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
  <Route index element={<AdminDashboardPage />} />
  <Route path="duas" element={<DuasManagerPage />} />
  <Route path="journeys" element={<JourneysManagerPage />} />
  <Route path="journeys/:journeyId/duas" element={<JourneyDuasManagerPage />} />
  <Route path="categories" element={<CategoriesManagerPage />} />
  <Route path="collections" element={<CollectionsManagerPage />} />
  <Route path="users" element={<UsersManagerPage />} />
</Route>
```

### Admin Hook Pattern

Admin hooks follow a consistent pattern with CRUD operations and optimistic updates:

```typescript
export function useAdminDuas() {
  const queryClient = useQueryClient();

  // List query
  const duasQuery = useQuery({
    queryKey: ['admin', 'duas'],
    queryFn: fetchDuas,
  });

  // Create mutation with cache invalidation
  const createMutation = useMutation({
    mutationFn: createDua,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'duas'] });
      toast.success('Dua created');
    },
  });

  // Update/Delete mutations follow same pattern
  return { duasQuery, createMutation, updateMutation, deleteMutation };
}
```

### Journey-Dua Management Hooks

`useAdminJourneys.ts` provides additional hooks for managing dua assignments within journeys:

| Hook | Purpose |
|------|---------|
| `useAdminJourneyDuas(journeyId)` | Fetch duas assigned to a journey |
| `useAssignDuaToJourney()` | Add/update a dua in a journey with time slot |
| `useRemoveDuaFromJourney()` | Remove a dua from a journey |
| `useReorderJourneyDuas()` | Batch update sort order and time slots |
| `useToggleJourneyFeatured()` | Toggle featured status |
| `useToggleJourneyPremium()` | Toggle premium status |

### Admin Types

Admin types are defined in `src/types/admin.ts` with both DB row types (snake_case) and frontend types (camelCase):

```typescript
// Database row type
interface AdminDuaRow {
  id: number;
  title_en: string;
  category_id: number | null;
  // ... snake_case columns
}

// Frontend type
interface AdminDua {
  id: number;
  titleEn: string;
  categoryId: number | null;
  // ... camelCase properties
}

// Journey-Dua assignment types
interface JourneyDuaAssignment {
  id: number;
  journeyId: number;
  duaId: number;
  timeSlot: TimeSlot;
  sortOrder: number;
  duaTitle?: string;
  duaArabic?: string;
}

interface AssignDuaInput {
  journeyId: number;
  duaId: number;
  timeSlot: TimeSlot;
}
```

## XP & Level System

```typescript
// Level threshold formula: 50 * level^2 + 50 * level
// Level 1: 0-100 XP, Level 2: 100-300 XP, Level 3: 300-600 XP, etc.
const calculateLevel = (xp: number): number => {
  let level = 1;
  while (50 * level * level + 50 * level <= xp) {
    level++;
  }
  return level;
};
```

## Environment Variables

### Web App (.env)

```bash
# Firebase (required). Get the values from Firebase Console > Project Settings > General > Web app.
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=rizq-app-c6468
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...

# "true" points the web app at the Firebase emulators (used by e2e tests)
VITE_USE_FIREBASE_EMULATORS=false

# App Check (optional). Empty = off. Owner steps: docs/APP-CHECK-SETUP.md
VITE_APPCHECK_SITE_KEY=
VITE_APPCHECK_DEBUG_TOKEN=   # localhost only, secret, dev builds only
```

### iOS App

Firebase configuration is in `RIZQ-iOS/RIZQ/Resources/GoogleService-Info.plist` (generated from Firebase Console).

### Firebase Project

**Project ID**: `rizq-app-c6468`
**Firestore Location**: `nam5` (North America multi-region)

| Service | Status |
|---------|--------|
| Firebase Auth | ✅ Active (Google Sign-In) |
| Firestore | ✅ Active (content + user data) |
| Firebase Hosting | Not used |
| Firebase Storage | Not used |

## Testing

### Web E2E Tests (Playwright)

Test files live in `e2e/` directory. Configuration in `playwright.config.ts`:

| Setting | Value |
|---------|-------|
| Test directory | `./e2e` |
| Base URL | `http://localhost:8081` |
| Browser | Chromium |
| Timeout | 30 seconds |
| Dev server | `npm run dev` on port 8081 |

Run tests: `npx playwright test`

### iOS Unit Tests (XCTest + TCA TestStore)

Test files in `RIZQ-iOS/RIZQTests/`. Pattern:

```swift
@MainActor
func testActionSuccess() async {
    let store = TestStore(initialState: Feature.State()) {
        Feature()
    } withDependencies: {
        $0.firestoreUserClient.someMethod = { _ in .mock }
        $0.continuousClock = ImmediateClock()
    }

    await store.send(.actionTapped) { $0.isLoading = true }
    await store.receive(.actionCompleted) { $0.isLoading = false }
}
```

### MCP Servers

Two MCP servers configured in `.mcp.json` for development:

| Server | Purpose |
|--------|---------|
| Playwright | Browser automation and E2E testing |
| Firebase | Firestore data management via Admin SDK |

## iOS App Development

For detailed iOS conventions, see `RIZQ-iOS/CLAUDE.md`. Key points:

### TCA Feature Pattern

```swift
@Reducer
struct MyFeature {
  @ObservableState
  struct State: Equatable {
    var items: [Item] = []
    var isLoading = false
  }

  enum Action {
    case onAppear
    case itemsLoaded(Result<[Item], Error>)
  }

  @Dependency(\.firestoreClient) var firestoreClient

  var body: some ReducerOf<Self> {
    Reduce { state, action in
      switch action {
      case .onAppear:
        state.isLoading = true
        return .run { send in
          let items = try await firestoreClient.fetchItems()
          await send(.itemsLoaded(.success(items)))
        }
      // ...
      }
    }
  }
}
```

### Firestore Service Pattern (iOS)

```swift
// FirestoreContentService handles all content queries
public func fetchAllDuas() async throws -> [Dua] {
  let snapshot = try await db.collection("duas")
    .order(by: "id")
    .getDocuments()

  return snapshot.documents.compactMap { doc -> Dua? in
    try? mapDocumentToDua(doc.data(), documentId: doc.documentID)
  }
}
```

### iOS Tab Lifecycle Pattern

Features use `becameActive` to refresh data when their tab is selected:

```swift
case .becameActive:
    return .run { send in
        let items = try await firestoreClient.fetchItems()
        await send(.itemsLoaded(.success(items)))
    }
```

### iOS Service Timeout Pattern

Services use task groups with timeouts to prevent stuck loading states:

```swift
// 10-second timeout for journey fetching, fallback to SampleData
// 8-second timeout for adkhar habits, fallback to empty arrays
return .run { send in
    let result = try await withThrowingTaskGroup(of: [Item].self) { group in
        group.addTask { try await service.fetch() }
        group.addTask {
            try await clock.sleep(for: .seconds(10))
            throw TimeoutError()
        }
        return try await group.next()!
    }
    await send(.loaded(.success(result)))
} catch: { _, send in
    await send(.loaded(.success(SampleData.items)))
}
```

### iOS Logging

Use structured Logger instead of print statements:

```swift
import os
private let logger = Logger(subsystem: "com.rizq.app", category: "FeatureName")
logger.debug("Loading items...")
logger.error("Failed to fetch: \(error.localizedDescription)")
```

### Build Verification (iOS)

Always verify the iOS build after changes:

```bash
cd RIZQ-iOS && xcodebuild -scheme RIZQ \
  -destination 'platform=iOS Simulator,name=iPhone 17' \
  build 2>&1 | grep -E "(error:|BUILD SUCCEEDED|BUILD FAILED)"
```

### iOS Project Commands

| Command | Purpose |
|---------|---------|
| `bundle exec fastlane test` | Run all tests |
| `bundle exec fastlane build` | Build release IPA |
| `bundle exec fastlane beta` | Upload to TestFlight |
| `xcodegen generate` | Regenerate Xcode project |

## Zero-Cost Rules

RIZQ is free forever and must cost nothing to run.

- The Firebase project stays on the **Spark** plan. Never attach a billing account.
- No Cloud Functions, no Cloud Storage, no server-side AI (Firebase AI Logic, Vertex, any paid API), no App Hosting. They need the paid plan. `bash scripts/check-cost-guard.sh` fails the build if one appears.
- No hosted audio. Audio ships inside the app bundle or is not offered.
- Anything heavy (search, recommendations, speech, analytics maths) runs on the device.
- Content comes from `content/content.json`, bundled into both apps. Clients never query content collections in normal use: they read `meta/content` at most every 6 hours and download content only when its `version` is higher. After editing content: raise `version`, `npm run content:build`, commit, redeploy web. After admin-panel edits: `node scripts/export-content.cjs` (owner, needs the service key), commit, redeploy.
- **User data budget per session: at most 10 reads and 7 writes** (profile 1, 7-day activity ≤7, `user_routines` 1, `meta/content` ≤1; one outbox batch). Never read a whole user subcollection. Never use a transaction or a listener on the completion path. All completions go through the outbox (`docs/DATA-CONTRACT.md`).
- Every new Firestore call site states its reads and writes in the PR description.
- When Firestore refuses with `resource-exhausted`, cloud calls pause for 30 minutes and the app runs from the bundle and the device.
- App Check is wired but off. Rollout and enforcement: `docs/APP-CHECK-SETUP.md`. Never enforce before the metrics say so.

## Don't

### Web App
- Don't modify files in `src/components/ui/` (shadcn/ui primitives)
- Don't hardcode colors (use CSS variables or Tailwind classes)
- Don't skip loading/empty states
- Don't forget `pb-24` on pages (nav bar clearance)
- Don't use `any` types without proper mapping functions
- Don't commit console.log statements
- Don't add premium, paywall or invented user-number claims to user-facing UI (the product is free forever)
- Don't store passwords or sensitive data in localStorage

### iOS App
- Don't put business logic in SwiftUI views (use TCA reducers)
- Don't use `@State` for domain data (use TCA `@ObservableState`)
- Don't access TCA dependencies outside reducers
- Don't use `@DependencyClient` macro (use manual struct registration)
- Don't skip build verification after changes
- Don't assume property types—verify in model files first

### Firebase
- Don't write to content collections (`duas`, `journeys`) from client—use Admin SDK
- Don't expose Firestore in security rules without auth checks for user data
- Don't use raw Firestore timestamps—convert to Swift `Date` or JS `Date`

## Do

### Web App
- Use Framer Motion for all animations
- Use `cn()` for conditional class merging
- Map Firestore documents to frontend types with explicit mapper functions
- Use `getDb()` and `getFirebaseAuth()` from `@/lib/firebase` (never init Firebase in a component)
- Provide prophetic context for duas when available
- Test on mobile viewport (app is mobile-first)

### iOS App
- Use `@ObservableState` for all TCA state
- Use `@Bindable var store` for binding support
- Extract subviews for complex views
- Test reducer logic with `TestStore`
- Use `.run` effects for async work
- Capture state values before entering `.run` blocks
- Run build verification after every change
- Use `Logger` instead of `print` for debugging
- Implement `becameActive` pattern for tab refreshes
- Add service timeouts with fallback to SampleData

### Firebase
- Use `scripts/seed-firestore.cjs` to sync content to Firestore
- Use camelCase for Firestore field names
- Use Firestore security rules for user data access control
- Check `firestore.rules` before deploying rule changes
