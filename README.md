# JARVIS-X

<div align="center">

**A Powerful AI Personal Assistant Inspired by Tony Stark's JARVIS**

*Powered by Groq AI • Built with Node.js • Voice Enabled*

[![Node.js](https://img.shields.io/badge/Node.js-v18+-green.svg)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Groq](https://img.shields.io/badge/AI-Groq_Powered-orange.svg)](https://groq.com/)

</div>

## ✨ Features

### 🧠 AI-Powered Intelligence
- **Natural Language Processing** via Groq API (llama-3.1-8b-instant)
- **Intent Analysis** for smart command routing
- **Conversational AI** with memory and context awareness

### 🎤 Voice Interface
- **Speech-to-Text** using OpenAI Whisper API
- **Text-to-Speech** with natural voice synthesis
- **Wake Word Detection** ("Jarvis" activation)
- **Continuous Listening** mode

### 📁 File System Control
- Create, edit, delete files and folders
- Safe path validation and access controls
- Automatic workspace management
- File content reading and analysis

### 💻 System Integration
- Run terminal commands safely
- Open applications across platforms
- System information monitoring
- Process management

### 🌐 Web & API Integration
- **Weather** forecasts (OpenWeather API)
- **News** updates (NewsAPI)
- **Wikipedia** search and summaries
- **YouTube** video search
- **Cryptocurrency** prices
- **Translation** services

### 🚀 Code Generation
- **Full project generation** from natural language
- **Multi-framework support** (React, Vue, Express, etc.)
- **Automatic dependency management**
- **Project scaffolding** with best practices
- **Code execution** and testing

### 🔒 Safety & Security
- **Destructive operation confirmation**
- **Path traversal protection**
- **Command sanitization**
- **Automatic backups** for critical operations
- **Configurable safety levels**

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ 
- **npm** or **yarn**
- **Groq API Key** (required)

### Installation

1. **Clone and setup**
   ```bash
   git clone <your-repo-url>
   cd jarvis-x
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your API keys
   ```

3. **Required Configuration**
   ```env
   GROQ_API_KEY=your_groq_api_key_here
   ```

4. **Optional APIs** (for enhanced features)
   ```env
   OPENWEATHER_API_KEY=your_openweather_key
   NEWS_API_KEY=your_news_api_key
   YOUTUBE_API_KEY=your_youtube_key
   OPENAI_API_KEY=your_openai_key  # For voice features
   ```

5. **Run Jarvis-X**
   ```bash
   npm start
   ```

---

## 🎯 Usage Examples

### File Operations
```
jarvis> Create a file called hello.txt with content "Hello World"
jarvis> Delete the file example.txt
jarvis> Read the contents of package.json
jarvis> List all files in the src directory
```

### System Control
```
jarvis> Run the command 'npm --version'
jarvis> Open Visual Studio Code
jarvis> Show system information
jarvis> What processes are running?
```

### Web & Information
```
jarvis> What's the weather in Tokyo?
jarvis> Show me the latest technology news
jarvis> Search Wikipedia for quantum computing
jarvis> Find YouTube videos about Node.js tutorials
```

### Code Generation
```
jarvis> Create a React landing page with Tailwind CSS
jarvis> Generate a simple Python calculator project
jarvis> Build an Express.js API with user authentication
jarvis> List all my generated projects
```

### Voice Mode
```
jarvis> voice
# Now say: "Jarvis, what's the weather like today?"
```

---

## 🏗️ Architecture

```
jarvis-x/
├── src/
│   ├── core/
│   │   ├── groq-client.js      # AI client & chat
│   │   └── config.js           # Configuration management
│   ├── skills/
│   │   ├── file-operations.js  # File system operations
│   │   ├── system-control.js   # System commands
│   │   ├── web-apis.js        # Web service integrations
│   │   ├── voice-interface.js  # Speech processing
│   │   └── code-generator.js   # Project generation
│   └── utils/
│       ├── command-router.js   # Intent routing
│       └── safety.js          # Security & safety
├── workspace/                  # Generated projects
├── index.js                   # Main CLI interface
└── package.json
```

---

## ⚙️ Configuration

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GROQ_API_KEY` | ✅ | Groq API key for AI processing |
| `OPENWEATHER_API_KEY` | ⚠️ | Weather data (OpenWeatherMap) |
| `NEWS_API_KEY` | ⚠️ | News articles (NewsAPI) |
| `YOUTUBE_API_KEY` | ⚠️ | YouTube search (Google API) |
| `OPENAI_API_KEY` | ⚠️ | Speech-to-text (OpenAI Whisper) |

### Voice Settings
```env
VOICE_ENABLED=true
WAKE_WORD=jarvis
TTS_LANGUAGE=en
```

### Safety Settings
```env
CONFIRM_DESTRUCTIVE=true
MAX_FILE_SIZE=10485760  # 10MB
```

---

## 🎤 Voice Features

### Setup Voice Mode
1. **Install system dependencies**
   ```bash
   # Linux
   sudo apt install alsa-utils sox
   
   # macOS
   brew install sox
   ```

2. **Configure OpenAI API** (for STT)
   ```env
   OPENAI_API_KEY=your_openai_key
   ```

3. **Enable voice**
   ```env
   VOICE_ENABLED=true
   ```

### Voice Commands
- **Activation**: Say "Jarvis" followed by your command
- **Toggle**: Type `voice` to enable/disable
- **Status**: `voice status` for voice system info

---

## 🔒 Safety Features

### Automatic Protections
- ✅ **Path validation** prevents system file access
- ✅ **Command sanitization** blocks dangerous operations  
- ✅ **Confirmation prompts** for destructive actions
- ✅ **Automatic backups** before file deletions
- ✅ **Sandboxed workspace** for generated projects

### Safety Commands
```bash
safety on      # Enable safety confirmations
safety off     # Disable safety confirmations  
safety status  # Show safety status
```

---

## 🛠️ API Integration

### Getting API Keys

1. **Groq** (Required)
   - Visit: https://console.groq.com/
   - Create account → API Keys → Generate key

2. **OpenWeather** (Optional)
   - Visit: https://openweathermap.org/api
   - Free tier: 1000 calls/day

3. **NewsAPI** (Optional)
   - Visit: https://newsapi.org/
   - Free tier: 1000 requests/day

4. **YouTube Data API** (Optional)
   - Visit: https://console.developers.google.com/
   - Enable YouTube Data API v3

5. **OpenAI** (Optional - Voice)
   - Visit: https://platform.openai.com/
   - For Whisper STT functionality

---

## 📋 Commands Reference

### Core Commands
| Command | Description | Example |
|---------|-------------|---------|
| `help` | Show all commands | `help` |
| `status` | System status | `status` |
| `clear` | Clear screen | `clear` |
| `exit`/`quit` | Exit application | `exit` |

### File Operations
| Action | Example |
|--------|---------|
| Create file | `Create a file called test.js with some code` |
| Delete file | `Delete the file old-data.txt` |
| Read file | `Show me the contents of README.md` |
| List directory | `List files in the current folder` |

### System Control
| Action | Example |
|--------|---------|
| Run command | `Run the command 'ls -la'` |
| Open app | `Open Firefox browser` |
| System info | `Show system information` |
| Process list | `What processes are running?` |

---

## 🚨 Troubleshooting

### Common Issues

**"Groq API Error"**
- ✅ Check `GROQ_API_KEY` in `.env`
- ✅ Verify API key is valid
- ✅ Check internet connection

**"Voice not working"**
- ✅ Set `OPENAI_API_KEY` for STT
- ✅ Install system audio dependencies
- ✅ Check microphone permissions

**"Permission denied"**
- ✅ Ensure proper file permissions
- ✅ Check workspace path exists
- ✅ Verify safety settings

**"Command not found"**
- ✅ Check system PATH
- ✅ Verify command exists
- ✅ Review allowed commands list

### Debug Mode
```bash
NODE_ENV=development npm start
```

---

## 🤝 Contributing

We welcome contributions! Here's how to get started:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature-name`
3. **Commit** changes: `git commit -m "Add feature"`
4. **Push** to branch: `git push origin feature-name`
5. **Submit** a Pull Request

### Development Setup
```bash
git clone <your-fork>
cd jarvis-x
npm install
npm run dev  # Development mode with auto-reload
```

---

## 📝 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **Groq** for powerful AI inference
- **OpenAI** for Whisper speech recognition
- **Node.js** community for excellent libraries
- **Tony Stark** for the inspiration 🦾

---

## 🔗 Links

- **Documentation**: [Full API Docs](docs/)
- **Issues**: [GitHub Issues](https://github.com/your-repo/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-repo/discussions)

---

<div align="center">

**Built with ❤️ by the Jarvis-X Team**

*"Sometimes you gotta run before you can walk." - Tony Stark*

</div>
