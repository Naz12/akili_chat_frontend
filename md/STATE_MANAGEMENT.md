# State Management Guide

## Architecture Overview

This app uses a **hybrid state management approach** with clear separation of concerns:

1. **React Query** - Server state (API data)
2. **Zustand** - Client UI state
3. **URL Params** - Navigation/shareable state
4. **localStorage** - Persistence (via Zustand persist middleware)

## State Categories

### 1. Server State (React Query)
**Location:** `src/lib/api/chat-queries.ts`

**Types:**
- `ChatSessionSummary[]` - List of chat sessions
- `ChatSessionMessage[]` - Messages for a session
- `ChatMessageResponse` - Response from sending a message

**Hooks:**
- `useChatSessions()` - Fetch all sessions
- `useSessionMessages(sessionId)` - Fetch messages for a session
- `useSession(sessionId)` - Get single session
- `useDeleteSession()` - Delete mutation
- `useRenameSession()` - Rename mutation
- `useSendChatMessage()` - Send message mutation

**Query Keys:** `src/lib/api/chat-queries.ts` - `chatKeys` object

### 2. Client UI State (Zustand)
**Location:** `src/stores/`

**UI Store** (`ui-store.ts`):
- `sidebarOpen: boolean`
- `shareModalOpen: boolean`
- `openMenuId: string | null`
- `editingId: string | null`
- `searchQuery: string`

**Chat Store** (`chat-store.ts`):
- `activeChatId: string | null` (synced with URL)
- `replyTo: { id, content, role } | null`

**Preferences Store** (`preferences-store.ts`):
- `language: "en" | "am" | "om" | "ti"`

### 3. URL State (Next.js Router)
**Location:** Query parameters

**Params:**
- `?c={chatId}` - Active chat ID
- `?m={messageId}` - Deep link to message
- `?view={viewMode}` - View mode

**Sync:** URL is source of truth, synced with Zustand `chat-store`

### 4. Persistence (localStorage)
**Location:** Zustand persist middleware

**Stored:**
- UI preferences (sidebar state)
- Language preference
- Auth tokens (via `src/lib/api-client.ts`)

## Rules for AI Agents

### ✅ DO:
- Use React Query for **all API data** (sessions, messages, notifications)
- Use Zustand for **UI state** (modals, sidebar, editing states)
- Sync URL params with Zustand for **shareable state**
- Use `useSyncChatWithURL()` hook to sync chat ID
- Invalidate React Query cache after mutations
- Use optimistic updates in React Query mutations

### ❌ DON'T:
- Don't use `useState` for server data (use React Query)
- Don't duplicate state (e.g., don't keep sessions in both Context and local state)
- Don't fetch data directly in `useEffect` (use React Query hooks)
- Don't create new Context providers for simple UI state (use Zustand)
- Don't store server data in Zustand (use React Query cache)

## Migration Notes

✅ **COMPLETED:**
- Old `ChatSessionsProvider` → ✅ Migrated to `useChatSessions()` React Query hook
- Old `useChatSessions()` context → ✅ Migrated to React Query
- Component local `chats` state → ✅ Migrated to React Query `useSessionMessages()`
- Component local `activeId` → ✅ Migrated to `useChatStore().activeChatId` (synced with URL)
- Component local UI state → ✅ Migrated to `useUIStore()`
- `ChatClient` component → ✅ Fully migrated to React Query + Zustand

## Guest User Handling

**CRITICAL:** Guest user management is **fully preserved** in the new architecture:

- ✅ `sendChatMessage()` automatically adds `guest_uuid` for guest users (via `isGuestUser()` check)
- ✅ `listChatSessions()` handles guest sessions via device fingerprint
- ✅ `getSessionMessages()` works for both authenticated and guest users
- ✅ React Query hooks use these API functions, so guest handling is **automatic**
- ✅ No additional guest-specific logic needed in components
- ✅ Guest sessions are properly cached and invalidated by React Query
- ✅ Guest users can create, view, rename, and delete sessions (same as authenticated users)

## File Structure

```
src/
├── stores/              # Zustand stores (client state)
│   ├── ui-store.ts
│   ├── chat-store.ts
│   └── preferences-store.ts
├── lib/api/
│   ├── chat-queries.ts  # React Query hooks (server state)
│   └── chat.ts          # API functions
└── components/providers/
    └── query-provider.tsx  # React Query provider
```

