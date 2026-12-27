# VibeClub workspace setup

The existing React/Vite, Express, MongoDB and Socket.IO stack remains in use.
Run the backend with `npm install` and `npm run dev` in `backend`, and the
frontend with `npm install` and `npm run dev` in `frontend`.

## Services

- MongoDB is required for accounts, rooms, follows, direct messages and notifications.
  Set `MONGO_URI`, `JWT_SECRET` and `CLIENT_ORIGIN` in the backend environment.
- Set `VITE_API_URL` to the backend origin when deploying the frontend.
- The AI helper uses the existing Gemini integration. Configure its credentials
  as described in `backend/.env.example` and `backend/utils/gemini.js`.
  `AI_DAILY_LIMIT` controls the per-account daily allowance (default 20).
- News fetches BBC RSS and Remote OK's jobs feed on the backend. Check the
  publishers' terms and obtain any required permissions before public or
  commercial deployment. News links lead to the publisher. No headlines are
  generated. The feed cache is in process and refreshes after ten minutes.
- Calls use browser WebRTC, microphone/camera permission and a public STUN server.
  Production deployments need a configured TURN relay for networks where
  peer-to-peer connections cannot be established. The included call signaling
  state is intended for a single backend instance.

## Current boundaries

Direct messages support text, replies, reactions, edits, deletion and attachments
up to 500 KB. News bookmarks are stored in MongoDB for signed-in users and in
the current browser for guests. Room calls and direct calls require two connected
browsers for end-to-end verification.

Private and invite-only room modes, co-host roles, conversation pinning,
notification preferences and dedicated privacy settings remain to be implemented.
Room message editing, replies and attachments
also remain to be implemented. The existing room join approval flow is available.

Run `npm run build` in `frontend` for the production build. Verify the full
multi-user flows against a configured MongoDB and deployed news endpoints
before production release.
