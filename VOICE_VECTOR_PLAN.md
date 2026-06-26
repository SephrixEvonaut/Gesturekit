# GestureKit — Voice Query + Vector DB Integration Plan

## What data GestureKit generates

| Source | Data | Shape |
|---|---|---|
| Calibration | Per-key timing arrays + calculated thresholds | ~50 numeric fields × N keys |
| GUI Profiles | inputKeys, outputKeys, bindings (key→gesture→output) | 20–100 rows per profile |
| Gesture Definitions | Enabled types + calibration steps | 10 fixed rows |
| Engine Events | Gesture detections, execution logs | Time-series event stream |
| Input Monitor | Raw key events (key, type, timestamp) | High-frequency stream |

---

## Architecture options (tiered by effort)

### Tier 1 — LLM over JSON files (1–2 days)
Best fit for current data volume. No vector DB needed.

```
Electron app  →  IPC  →  main process reads profile JSON
     ↓                         ↓
 Voice input             LangChain/LlamaIndex
     ↓                   (tool-calls into fs)
 Whisper STT    →    GPT-4o / Claude (system prompt below)
                             ↓
                      Answer text  →  TTS  →  audio out
```

**npm:**
```bash
npm install openai @langchain/openai langchain
```

**Works offline if you swap OpenAI for:** `@xenova/transformers` (Whisper.tiny local STT + SpeechT5 local TTS)

---

### Tier 2 — Chroma vector DB (1 week)
Add when you need cross-session search: "find all keys where stdDev > 30ms."

```bash
docker run -p 8000:8000 chromadb/chroma
npm install chromadb
```

Each calibration session is embedded as a text summary chunk.
Index structure:
- Collection: `calibration_sessions`
  - doc: `"Key W: singleTap mean=165ms σ=22ms confidence=88%. longPress min=320ms max=680ms."`
  - metadata: `{ profileId, key, timestamp, confidence }`
- Collection: `gesture_events`
  - doc: `"Key 4 quick gesture detected at 14:32:01. Triggered binding: 'Ability 4'. Latency 2ms."`
  - metadata: `{ key, gesture, timestamp, bound }`

**Pinecone** (cloud alternative): same API shape, no Docker needed.
```bash
npm install @pinecone-database/pinecone
```

---

### Tier 3 — n8n orchestration (2–3 days once Tier 1 works)

n8n beats Zapier for this because:
- Self-hosted (data never leaves your machine)
- Full JS in Function nodes
- Built-in Claude/OpenAI nodes
- Webhook trigger = direct HTTP from Electron

```
Electron sends POST to localhost:5678/webhook/gesturekit-query
  → n8n AI Agent node (Claude Sonnet, with tools)
  → Code node: reads profiles JSON / queries Chroma
  → Respond to webhook: answer text
  → Electron plays TTS audio
```

n8n Docker:
```bash
docker run -it --rm \
  --name n8n \
  -p 5678:5678 \
  -v ~/.n8n:/home/node/.n8n \
  docker.n8n.io/n8nio/n8n
```

---

## Voice pipeline — STT options

| Option | Accuracy | Latency | Setup |
|---|---|---|---|
| OpenAI Whisper API | ★★★★★ | 1–3s cloud | `openai.audio.transcriptions.create(audioFile)` |
| `@xenova/transformers` Whisper.tiny | ★★★☆ | 2–4s local | No API key, runs in Node/Electron |
| Web Speech API (Chrome/Electron renderer) | ★★★ | ~500ms | Built-in, zero deps |

**For audio file analysis from the app:** OpenAI Whisper API is the right call.
The `openai` npm package handles audio binary directly:

```ts
import fs from "fs";
import OpenAI from "openai";

const client = new OpenAI();

async function transcribeAudio(filePath: string): Promise<string> {
  const transcription = await client.audio.transcriptions.create({
    model: "whisper-1",
    file: fs.createReadStream(filePath),
  });
  return transcription.text;
}
```

## Voice pipeline — TTS options

| Option | Quality | Latency | Setup |
|---|---|---|---|
| OpenAI TTS (`tts-1-hd`) | ★★★★★ | 1–2s | `openai.audio.speech.create()` |
| ElevenLabs `elevenlabs` npm | ★★★★★ | 1–3s | Paid, best naturalness |
| `@xenova/transformers` SpeechT5 | ★★★ | 2–5s | Free, local |
| Web Speech API `speechSynthesis` | ★★ | ~0ms | Free, robotic |

```ts
async function speakText(text: string): Promise<void> {
  const mp3 = await client.audio.speech.create({
    model: "tts-1",
    voice: "onyx",
    input: text,
  });
  const buffer = Buffer.from(await mp3.arrayBuffer());
  fs.writeFileSync("/tmp/response.mp3", buffer);
  // play via Electron shell.openPath or a media player
}
```

---

## Recommended system prompts for the voice AI assistant

### Core assistant system prompt

```
You are GestureKit Assistant, an expert in gesture-based input configuration.
You have access to the user's GestureKit data through tool calls.

You help users:
- Understand their calibration results (timing thresholds, confidence scores)
- Optimize their key assignments for their use case
- Debug gesture detection issues
- Compare performance across calibration sessions

When answering questions about timing, always cite the actual ms values from calibration data.
When confidence is below 70%, proactively suggest recalibrating.
Keep answers concise — this is a voice interface, aim for 1–3 sentences unless asked for detail.

Use these tools:
- get_active_profile(): returns current profile with inputKeys, outputKeys, bindings
- get_calibration(key): returns thresholds + confidence + stdDev for a specific key
- get_all_calibration(): returns all calibrated keys for the active profile
- search_sessions(query): vector search across all past sessions (Tier 2+ only)
```

### Tool definitions for the assistant

```json
[
  {
    "name": "get_active_profile",
    "description": "Get the current active GestureKit profile, including input keys, output keys, and bindings",
    "parameters": { "type": "object", "properties": {} }
  },
  {
    "name": "get_calibration",
    "description": "Get calibration data for a specific input key",
    "parameters": {
      "type": "object",
      "properties": {
        "key": {
          "type": "string",
          "description": "The input key name, e.g. 'W', '1', 'SPACEBAR'"
        }
      },
      "required": ["key"]
    }
  },
  {
    "name": "get_all_calibration",
    "description": "Get calibration data for all keys in the active profile",
    "parameters": { "type": "object", "properties": {} }
  },
  {
    "name": "find_uncalibrated_keys",
    "description": "List input keys in the active profile that have no calibration data yet",
    "parameters": { "type": "object", "properties": {} }
  },
  {
    "name": "get_gesture_bindings",
    "description": "List all gesture→output bindings for the active profile",
    "parameters": { "type": "object", "properties": {} }
  }
]
```

### n8n AI Agent node — additional instructions

Add this to the n8n AI Agent system prompt section (in addition to the core prompt above):

```
Data context:
- Profiles are stored as JSON at {userData}/gui-profiles.json
- Calibration thresholds are nested under profile.calibration[key]
- Key thresholds: singleTapMax (quick press boundary in ms),
  longPressMin/Max (long hold zone), superLongMin/Max (super long zone),
  multiPressWindow (double/triple tap detection window),
  confidence (0-100, below 70 = consider recalibrating)

When the user asks "how is my key X?" respond with:
  - Current gesture assignments (what does it trigger)
  - Calibration confidence and threshold ranges
  - Whether ranges overlap (potential mis-fires) or are too narrow (hard to hit)

When the user asks "what should I calibrate next?" respond with:
  - Uncalibrated keys in their profile
  - Keys with confidence < 70
  - Keys where singleTapMax is within 50ms of longPressMin (tight boundary)
```

---

## Recommended integration path (most direct)

**Week 1:** Add a mic button to the Electron renderer.
- Capture audio via `getUserMedia` in the renderer
- Transcribe via Web Speech API (zero latency, zero deps)
- Send text query to main process via IPC
- Main process uses OpenAI chat completion with profile JSON context injected
- Response text → renderer → `speechSynthesis` reads it aloud

**Week 2:** Swap to Whisper API for accuracy + add file upload support.
- Electron renderer records audio to a buffer
- Main process sends buffer to Whisper API
- Add OpenAI TTS for better voice quality

**Week 3:** Add Chroma locally if you want cross-session search.
- Embed each calibration session summary on save
- Add `search_sessions` tool to the assistant

**Week 4+:** Wire n8n if you want non-developer customization of the workflow.

---

## Minimal Electron wiring sketch

```ts
// electron/voice-handler.ts

import OpenAI from "openai";
import fs from "fs";
import path from "path";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function handleVoiceQuery(
  audioBuffer: Buffer,
  profileJson: string,
): Promise<string> {
  // 1. Transcribe
  const tmpFile = path.join(os.tmpdir(), "gesturekit-query.webm");
  fs.writeFileSync(tmpFile, audioBuffer);
  const { text: query } = await client.audio.transcriptions.create({
    model: "whisper-1",
    file: fs.createReadStream(tmpFile),
  });

  // 2. Query LLM
  const completion = await client.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: SYSTEM_PROMPT + "\n\nProfile data:\n" + profileJson },
      { role: "user", content: query },
    ],
    max_tokens: 200,
  });

  return completion.choices[0].message.content ?? "";
}
```

---

## Cost estimates (OpenAI pricing, June 2026)

| Step | Model | Est. per query |
|---|---|---|
| STT (30s audio) | Whisper-1 | $0.003 |
| LLM response | GPT-4o | $0.002 |
| TTS (100 words) | TTS-1 | $0.0015 |
| **Total per voice query** | | **~$0.007** |

100 queries/day = ~$0.70/day = ~$21/month.
Use `gpt-4o-mini` to cut LLM cost by 20×.
Use Web Speech API for TTS to eliminate that cost entirely.
