# BridgeMix

BridgeMix is a beginner-friendly DJ mixing MVP built with React, TypeScript, Vite, and the Web Audio API. It runs fully in the browser with no backend, no authentication, and no cloud dependencies.

## MVP Features

- Two independent decks with drag-and-drop audio loading for MP3, WAV, M4A, and OGG
- Web Audio playback with play/pause, seeking, gain, EQ, looping, cue points, and tempo control
- BPM estimation with manual override and beat-sync helpers
- Equal-power crossfader and master volume mixer controls
- Canvas waveform display with clickable seeking and cue markers
- Transition compatibility scoring with bridge-track recommendations
- Built-in beginner guide covering cueing, syncing, looping, EQ, phrasing, and crossfading
- Responsive dark UI tuned for phones through large desktop screens

## Installation

```bash
npm install && npm run dev
```

Build for production:

```bash
npm run build
```

## Controls

### Deck Controls

- **Play / Pause**: Starts or stops the selected deck
- **Seek slider + waveform click**: Jump anywhere in the loaded track
- **Tempo slider**: Changes playback speed from -10% to +10%
- **BPM field**: Override the detected BPM manually
- **Loop selector**: Creates Off, 4-beat, 8-beat, or 16-beat loops from the current playhead
- **Cue buttons**: Store and recall up to 3 cue points per deck
- **EQ**: Adjust low, mid, and high frequency bands
- **Deck Gain**: Trim the deck volume before it reaches the crossfader and master output
- **Beat Sync**: Matches the deck tempo to the other loaded deck

### Mixer + Guide

- **Crossfader**: Uses an equal-power curve for smoother blends
- **Master Volume**: Controls overall output level
- **Transition Guide**: Scores BPM compatibility and suggests transition strategies
- **Prepare Transition**: Aligns Deck B toward Deck A and resets Deck B to its first cue or start

## Keyboard Shortcuts

- **A**: Play/pause Deck A
- **L**: Play/pause Deck B
- **S**: Prepare transition
- **Left / Right Arrow**: Move the crossfader
- **?**: Open or close the beginner guide
- **Waveform focus + Left / Right Arrow**: Nudge the playhead by 5 seconds
- **Waveform focus + Home / End**: Jump to start or end

## Technical Limitations

- BPM detection is a lightweight heuristic and may be less accurate on complex or low-drum material
- Tempo changes affect pitch because the MVP uses playback-rate control only
- Looping is anchored from the current playhead rather than bar-detected phrase markers
- Harmonic key analysis is not implemented yet; the key bonus is shown as a future placeholder
- Session track history exists only in the current browser session and is not persisted

## Next Steps

- Add headphone cue routing and split-output monitoring
- Add phrase detection, beat grids, and visual downbeat markers
- Add real-time key detection and harmonic mix guidance
- Persist playlists, cue points, and session state locally
- Add touch-optimized jog controls and MIDI controller support
