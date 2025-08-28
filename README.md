# Brobot Frontend (Pose & Rep Coach)

Lightweight React UI for live shoulder press pose tracking, per-arm angle progress bars, rep counting, and movement phase feedback. Connects to a backend that streams a combined WebSocket feed (video frames + keypoints). 

## 1. Quick Start (TL;DR)

Have the backend runnning on your Axelera Metis evaluation system.

On your client device with Node & npm:

```bash
git clone <repo-url>
cd pioneer10-brobot-fnd
npm install
npm start
```

Open <http://localhost:3000> and set / confirm the backend URL in the bottom bar (or add `?backend=http://IP:PORT` to the address).

## 2. Prerequisites

Mandatory:

1. Node.js 18+
2. npm (ships with Node)
3. Backend providing a WebSocket endpoint that emits a 'combined' channel payload with:
   - `frame` (base64 JPEG) and/or binary frame
   - `meta.master_detections.keypoints` (array of person keypoint arrays)
   - optional `meta.master_detections.scores`, `boxes`, `mirrored`, `format`

Recommended (dev quality):

4. This was only tested on Google Chrome

## 3. Installation & Environment

1. Clone & install deps:

   ```bash
    git clone <repo-url>
    cd pioneer10-brobot-fnd
    npm install
    ```
    
2. Start dev server:

   ```bash
    npm start
    ```

3. Configure backend URL (choose one):

   - **Recommended:** In-app bottom bar input (persists to localStorage, auto-reloads)
   - Query param (immediate, not persisted): `http://localhost:3000/?backend=http://192.168.1.50:5000`
   - (Fallback) default inside `src/config/api.js` if neither of the above set

4. Begin stream: press “Start Live Stream”. You should see video canvas + rep UI populate when frames/keypoints arrive.

## 4. Runtime Data Flow

```text
WebSocket 'combined' message
   ├─ frame (jpeg/base64) → VideoFeedPanel draws to <canvas>
   └─ meta.keypoints      → AnalysisPanel → analyzePose()
                                                 ├─ angles (left/right elbow chain)
                                                 ├─ phase classification (down / in_motion / up / etc.)
                                                 └─ symmetry + quality
                                                            ↓
                                              useRepCounter.onPhase (counts reps on low→up transitions)
                                                            ↓
                                              RepCounter + RepProgressBar visual feedback
```

## 5. File / Directory Overview

```text
src/
   index.js                # React entry point
   index.css               # Global/base styles
   App.js                  # Root component wiring BrobotDashboard
   config/
      api.js                # Backend base URL resolver (query param > localStorage > default)
   components/
      BrobotDashboard.js    # High-level layout: analysis panel, video panel, controls
      AnalysisPanel.js      # Pose processing, phase banner, bars, symmetry, rep wiring
      VideoFeedPanel.js     # Canvas drawing (frames + keypoint overlay)
      RepCounter.js         # Circular rep display, target controls (+ / − / Reset)
      RepProgressBar.js     # Vertical angle bar with phase zones & current fill
   hooks/
      useRepCounter.js      # Rep counting logic (phase transition driven)
      usePageVisibility.js  # Pauses streaming when tab hidden (energy/bandwidth save)
   services/
      websocketService.js   # Subscription-based wrapper over WebSocket events
   utils/
      poseCalculations.js   # analyzePose pipeline (angles, phases, symmetry, quality)
      logger.js             # Level-based console logging
package.json              # Scripts & dependencies
README.md                 # This file
```

Key pipeline (`poseCalculations.analyzePose`):

1. Extract left/right elbow chain (shoulder–elbow–wrist) angles.
2. Classify each angle into configured phases.
3. Compute symmetry & per-side quality categories.
4. Determine overall phase from averaged angle.
5. Return object consumed by UI + rep logic.

## 6. Extending

(Theory) Add new exercise:

1. Edit `EXERCISE_CONFIG` in `poseCalculations.js` with new `angle_points`, `phases`, `scoring_map`.
2. Pass the new `exerciseType` into `App` / `BrobotDashboard` (UI selection not yet implemented).
3. Adjust `RepProgressBar` if zones differ (colors or range layout).

Add gamification (examples): streak tracking, badges, angle smoothing, predictive coaching.