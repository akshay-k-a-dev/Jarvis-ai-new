# Voice Setup Guide

## Text-to-Speech Setup

### Linux (Ubuntu/Debian)
```bash
sudo apt update
sudo apt install espeak espeak-data
```

### macOS
```bash
# macOS has built-in 'say' command - no installation needed
say "Hello World"
```

### Windows
```bash
# Windows has built-in SAPI - node-say will use it automatically
npm install -g windows-build-tools  # if needed
```

## Testing Voice Features

1. **Enable voice mode**: Type `voice` in Jarvis-X
2. **Test TTS**: Any response will be spoken
3. **Check status**: Type `voice status`

## Voice Commands Available

- `voice` - Toggle voice mode on/off  
- `voice status` - Show voice system status
- `voice start` - Start listening (placeholder)
- `voice stop` - Stop listening

## Offline Speech Recognition (Advanced)

For full offline STT, you can integrate:

### Option 1: Vosk (Recommended)
```bash
npm install vosk
# Download language model
wget https://alphacephei.com/vosk/models/vosk-model-en-us-0.22.zip
unzip vosk-model-en-us-0.22.zip
```

### Option 2: PocketSphinx  
```bash
sudo apt install pocketsphinx pocketsphinx-en-us
npm install pocketsphinx
```

### Option 3: Mozilla DeepSpeech
```bash
npm install deepspeech
# Download pre-trained model (large file)
```

## Current Implementation

- ✅ **TTS**: Multi-platform (espeak/say/node-say)
- ⚠️ **STT**: Simulated (ready for offline integration)
- ✅ **Voice Toggle**: Full toggle functionality
- ✅ **Wake Word**: Framework ready (needs STT)

## Production Setup

For production use:
1. Install espeak or ensure 'say' is available
2. Integrate offline STT library of choice
3. Configure wake word sensitivity
4. Set up audio device permissions
