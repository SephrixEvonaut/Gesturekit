# GestureKit — Full Project Structure

Use this document to plan batches (3–6) for sending source files to an LLM so it can fully understand the project's features, connections, and architecture.

---

## Root Config / Docs

```
gesturekit/
├── package.json              # Dependencies, scripts, project metadata
├── package-lock.json         # Lockfile
├── tsconfig.json             # Root TypeScript config
├── .gitignore
├── README.md                 # Project overview / usage
├── DISCORD_SETUP.md          # Discord bot integration setup
├── gcdManagerREADME.md       # GCD (gesture/cooldown) manager docs
├── reversion_protocol.md     # Reversion / rollback protocol docs
├── .vscode/
│   └── tasks.json            # VS Code task definitions (e.g. run tests)
```

---

## `src/` — Core Engine (Backend)

The heart of the application. Gesture detection, key execution, profile management, timing, and hardware integration.

```
src/
├── index.ts                  # Main entry point — wires everything together
├── types.ts                  # Shared type definitions
├── utils.ts                  # General utilities
│
│  ── Input / Detection ──
├── inputListener.ts          # Listens for physical keyboard input
├── gestureDetector.ts        # Detects gesture patterns from input events
├── omegaGestureDetector.ts   # Advanced "Omega" gesture detection mode
│
│  ── Execution Pipeline ──
├── sequenceExecutor.ts       # Executes key sequences (steps, delays, holds)
├── interceptionExecutor.ts   # Intercepts and replaces key output
├── teensyExecutor.ts         # Sends commands to Teensy 4.0 USB HID device
├── executorFactory.ts        # Factory to select the right executor
├── keyOutputAdapter.ts       # Adapts key output to different backends
├── specialKeyHandler.ts      # Handles modifier keys, special combos
│
│  ── Timing / Randomization ──
├── humanRandomizer.ts        # Adds human-like randomization to timings
├── timerManager.ts           # Manages cooldown timers, intervals
├── cooldownManager.ts        # Per-key/per-gesture cooldown tracking
├── queuePressureMonitor.ts   # Monitors execution queue backpressure
├── trafficController.ts      # Controls execution flow / throttling
│
│  ── Profiles & Mappings ──
├── profileLoader.ts          # Loads JSON/YAML gesture profiles from disk
├── profileCompiler.ts        # Compiles profiles into runtime format
├── omegaMappings.ts          # Omega mode key→gesture mappings (Tank profile)
├── omegaProfiles.ts          # All 7 Omega profiles (class-specific bindings)
├── omegaTypes.ts             # Types for Omega mode structures
│
│  ── Calibration ──
├── calibrationManager.ts     # Manages timing calibration sessions
├── calibrationServer.ts      # HTTP server for calibration UI
├── calibrationCli.ts         # CLI interface for calibration
├── calibrationTypes.ts       # Calibration-specific types
│
│  ── Integration ──
├── discordController.ts      # Discord bot for remote control
├── logger.ts                 # Logging utility
│
│  ── Type Declarations ──
├── node-global-key-listener.d.ts  # Types for node-global-key-listener
└── robotjs.d.ts              # Types for robotjs
```

---

## `electron/` — Electron Main Process

Bridges the core engine to the Electron desktop app.

```
electron/
├── main.ts                   # Electron main process entry
├── preload.ts                # Preload script (context bridge for renderer)
├── engine-bridge.ts          # Bridges core engine into Electron process
├── ipc-handlers.ts           # IPC message handlers (main ↔ renderer)
└── tsconfig.json             # Electron-specific TS config
```

---

## `dist-electron/` — Compiled Electron Output

```
dist-electron/
├── main.js
├── main.js.map
├── preload.js
├── preload.js.map
├── engine-bridge.js
├── engine-bridge.js.map
├── ipc-handlers.js
├── ipc-handlers.js.map
└── package.json
```

---

## `renderer/` — Frontend (React + Vite + Tailwind)

The Electron renderer process — desktop UI for monitoring and configuring GestureKit.

```
renderer/
├── index.html                # HTML entry point
├── vite.config.ts            # Vite bundler config
├── tsconfig.json             # Renderer TS config
├── postcss.config.js         # PostCSS config (Tailwind)
├── tailwind.config.js        # Tailwind CSS config
│
├── src/
│   ├── main.tsx              # React entry point
│   ├── App.tsx               # Root component / router
│   ├── types.ts              # Frontend-specific types
│   │
│   ├── components/
│   │   ├── DemoModeBadge.tsx      # Badge showing demo mode status
│   │   ├── KeyPoolBuilder.tsx     # UI for building key pools
│   │   ├── PageHeader.tsx         # Reusable page header
│   │   ├── Sidebar.tsx            # Navigation sidebar
│   │   └── StatusBadge.tsx        # Status indicator badge
│   │
│   ├── hooks/
│   │   ├── useEngineStatus.ts     # Hook: engine running/stopped status
│   │   ├── useGestureEvents.ts    # Hook: real-time gesture event stream
│   │   └── useKeyEvents.ts        # Hook: real-time key event stream
│   │
│   ├── pages/
│   │   ├── Dashboard.tsx          # Main dashboard overview
│   │   ├── Calibration.tsx        # Calibration UI
│   │   ├── ExecutionPipeline.tsx  # Execution pipeline visualization
│   │   ├── GestureGallery.tsx     # Browse/view gestures
│   │   ├── InputMonitor.tsx       # Live input monitoring
│   │   ├── Profiles.tsx           # Profile management
│   │   ├── TimingEngine.tsx       # Timing engine visualization
│   │   └── TrafficController.tsx  # Traffic controller dashboard
│   │
│   ├── styles/
│   │   └── globals.css            # Global styles / Tailwind imports
│   │
│   └── utils/
│       └── statisticalTests.ts    # Statistical utility functions for UI
```

---

## `test/` — Test Suite (Jest)

```
test/
├── backendMode.spec.ts              # Backend mode integration tests
├── calibrationManager.spec.ts       # Calibration manager unit tests
├── concurrentExecution.spec.ts      # Concurrent execution behavior tests
├── cooldownManager.spec.ts          # Cooldown manager tests
├── gestureDetector.spec.ts          # Gesture detector unit tests
├── holdThroughNext.spec.ts          # Hold-through-next modifier tests
├── perKeyIsolation.spec.ts          # Per-key isolation tests
├── profileTrafficController.spec.ts # Profile + traffic controller tests
├── staggeredExecution.spec.ts       # Staggered execution tests
├── teensyExecutor.spec.ts           # Teensy executor unit tests
└── teensyIntegration.spec.ts        # Teensy hardware integration tests
```

---

## `profiles/` — Gesture Profile Data

JSON/YAML profiles defining gesture-to-action mappings.

```
profiles/
├── gesture-manifest.yaml                   # Master manifest of all gestures
├── example.json                            # Example/starter profile
├── swtor-omega-profile.json                # Legacy SWTOR Omega profile (59 macros)
├── swtor-vengeance-jugg.json               # SWTOR Vengeance Juggernaut profile
├── calibrated-profile-1769058565521.json   # Calibrated profile snapshot
├── calibrated-profile-1769082783093.json   # Calibrated profile snapshot
├── calibrated-profile-1769083522942.json   # Calibrated profile snapshot
├── concurrent-execution-test.json          # Test profile: concurrent execution
├── dual-key-test.json                      # Test profile: dual key
├── elongating-window-test.json             # Test profile: elongating window
├── per-key-isolation-test.json             # Test profile: per-key isolation
├── staggered-execution-test.json           # Test profile: staggered execution
├── KEYBIND_REFERENCE.md                    # Input keybind reference
├── OUTPUT_KEYBIND_REFERENCE.md             # Output keybind reference
├── omega-gesture-reference.html            # Omega gesture visual reference
└── y                                       # (misc)
```

---

## `scripts/` — Dev/Diagnostic Scripts

```
scripts/
├── analyzeConundrum.mjs          # Analyze specific timing conundrums
├── analyzeTrafficConundrums.mjs  # Analyze traffic controller issues
├── keyDiagnostic.mjs             # Key input diagnostic tool
├── manifestSync.ts               # Sync gesture manifest with profiles
├── preflight.mjs                 # Pre-flight checks before running
├── profileDetector.mjs           # Detect/list available profiles
├── teensyTest.ts                 # Test Teensy USB HID communication
├── timingCalibration.mjs         # Run timing calibration
├── verifyBehavior.mjs            # Verify expected behavior
└── verifyBindings.mjs            # Verify keybindings are correct
```

---

## `dist/` — Compiled Core Engine Output

Compiled JS + declaration files + source maps for every `src/` file. (Not needed for code review — mirrors `src/` 1:1.)

```
dist/
├── [every src/*.ts compiled to]:
│   ├── *.js
│   ├── *.js.map
│   ├── *.d.ts
│   └── *.d.ts.map
```

---

## Architecture Summary

```
┌─────────────────────────────────────────────────────┐
│                    Electron Shell                     │
│  electron/main.ts → engine-bridge.ts → ipc-handlers  │
│         ↕ IPC                    ↕ IPC                │
│  electron/preload.ts (context bridge)                 │
│         ↕                                             │
│  renderer/ (React + Vite + Tailwind UI)               │
│    pages: Dashboard, Calibration, Profiles, etc.      │
│    hooks: useEngineStatus, useGestureEvents, etc.     │
└─────────────────────────────────────────────────────┘
         ↕  engine-bridge wraps:
┌─────────────────────────────────────────────────────┐
│                   Core Engine (src/)                  │
│                                                       │
│  Input:     inputListener → gestureDetector           │
│             (or omegaGestureDetector for Omega mode)  │
│                        ↓                              │
│  Profiles:  profileLoader → profileCompiler           │
│             omegaMappings / omegaProfiles              │
│                        ↓                              │
│  Execution: executorFactory → sequenceExecutor        │
│             interceptionExecutor / teensyExecutor     │
│             keyOutputAdapter / specialKeyHandler      │
│                        ↓                              │
│  Timing:    humanRandomizer, timerManager,            │
│             cooldownManager, trafficController,       │
│             queuePressureMonitor                      │
│                        ↓                              │
│  Output:    Teensy USB HID / robotjs / interception   │
│                                                       │
│  Extras:    calibration (manager/server/cli)          │
│             discordController (remote control)        │
│             logger                                    │
└─────────────────────────────────────────────────────┘
         ↕  reads from:
┌─────────────────────────────────────────────────────┐
│  profiles/ — JSON/YAML gesture definitions            │
│  scripts/ — dev diagnostics & calibration tools       │
│  test/    — Jest test suite                           │
└─────────────────────────────────────────────────────┘
```

---

## Suggested Batch Strategy (for LLM ingestion)

| Batch | Focus | Files |
|-------|-------|-------|
| **1** | **Types, Config & Entry** | `package.json`, `tsconfig.json`, `src/types.ts`, `src/omegaTypes.ts`, `src/utils.ts`, `src/index.ts`, `src/logger.ts`, `README.md` |
| **2** | **Input → Detection → Profiles** | `src/inputListener.ts`, `src/gestureDetector.ts`, `src/omegaGestureDetector.ts`, `src/profileLoader.ts`, `src/profileCompiler.ts`, `src/omegaMappings.ts`, `src/omegaProfiles.ts` |
| **3** | **Execution Pipeline & Timing** | `src/executorFactory.ts`, `src/sequenceExecutor.ts`, `src/interceptionExecutor.ts`, `src/teensyExecutor.ts`, `src/keyOutputAdapter.ts`, `src/specialKeyHandler.ts`, `src/humanRandomizer.ts`, `src/timerManager.ts`, `src/cooldownManager.ts`, `src/trafficController.ts`, `src/queuePressureMonitor.ts` |
| **4** | **Electron Bridge & IPC** | `electron/main.ts`, `electron/preload.ts`, `electron/engine-bridge.ts`, `electron/ipc-handlers.ts`, `renderer/src/types.ts`, `renderer/src/App.tsx`, `renderer/src/main.tsx` |
| **5** | **Frontend UI** | All `renderer/src/pages/*.tsx`, `renderer/src/components/*.tsx`, `renderer/src/hooks/*.ts`, `renderer/src/utils/statisticalTests.ts` |
| **6** | **Calibration, Discord, Tests & Profiles** | `src/calibrationManager.ts`, `src/calibrationServer.ts`, `src/calibrationCli.ts`, `src/calibrationTypes.ts`, `src/discordController.ts`, select `test/*.spec.ts` files, key `profiles/*.json` |
