import chalk from 'chalk';
import GroqClient from '../core/groq-client.js';
import FileOperations from '../skills/file-operations.js';
import SystemControl from '../skills/system-control.js';
import WebAPIs from '../skills/web-apis.js';
import VoiceInterface from '../skills/voice-interface.js';
import CodeGenerator from '../skills/code-generator.js';
import SafetyManager from './safety.js';
import FileSystemAgent from '../agents/filesystem-agent.js';
import { config } from '../core/config.js';

class CommandRouter {
  constructor() {
    this.groq = new GroqClient(config.groq.apiKey);
    this.fileOps = new FileOperations();
    this.system = new SystemControl();
    this.web = new WebAPIs();
    this.voice = new VoiceInterface();
    this.codeGen = new CodeGenerator(this.groq);
    this.safety = new SafetyManager();
    this.fsAgent = new FileSystemAgent();

    this.setupSafetyWrappers();
  }

  setupSafetyWrappers() {
    // Wrap destructive operations with safety checks
    this.fileOps.deleteFile = this.safety.createSafeWrapper(
      this.fileOps.deleteFile.bind(this.fileOps), 
      'delete file'
    );
    
    this.fileOps.deleteFolder = this.safety.createSafeWrapper(
      this.fileOps.deleteFolder.bind(this.fileOps), 
      'delete folder'
    );
    
    this.system.runCommand = this.safety.createSafeWrapper(
      this.system.runCommand.bind(this.system), 
      'run command'
    );
  }

  async processCommand(input, context = {}) {
    try {
      console.log(chalk.blue('🤖 Processing command:'), input);

      // First check for direct file operation patterns
      if (this.isFileOperation(input)) {
        console.log(chalk.gray('Direct file operation detected'));
        return await this.handleDirectFileOperation(input, context);
      }

      // Check for code generation patterns
      if (this.isCodeGeneration(input)) {
        console.log(chalk.gray('Direct code generation detected'));
        return await this.handleDirectCodeGeneration(input, context);
      }

      // Analyze the intent using AI
      const intent = await this.groq.analyzeIntent(input);
      console.log(chalk.gray(`Intent: ${intent.intent} (${intent.confidence})`));

      // Route to appropriate handler based on intent
      switch (intent.intent) {
        case 'file_operation':
          return await this.handleFileOperation(intent, input, context);
        
        case 'system_control':
          return await this.handleSystemControl(intent, input, context);
        
        case 'web_search':
          return await this.handleWebSearch(intent, input, context);
        
        case 'code_generation':
          return await this.handleCodeGeneration(intent, input, context);
        
        case 'conversation':
          return await this.handleConversation(intent, input, context);
        
        default:
          return await this.handleGeneral(input, context);
      }
    } catch (error) {
      console.error(chalk.red('❌ Command processing error:'), error.message);
      return {
        success: false,
        error: error.message,
        response: "I encountered an error processing your request. Please try again."
      };
    }
  }

  isFileOperation(input) {
    const filePatterns = [
      /create\s+(a\s+)?file/i,
      /make\s+(a\s+)?file/i,
      /delete\s+(the\s+)?(file|folder|directory)/i,
      /remove\s+(the\s+)?(file|folder|directory)/i,
      /read\s+(the\s+)?file/i,
      /show\s+(me\s+)?(the\s+)?contents?\s+of/i,
      /list\s+(the\s+)?(files|directory|folder)/i,
      /create\s+(a\s+)?(folder|directory)/i,
      /make\s+(a\s+)?(directory|folder)/i,
      // Enhanced patterns for FileSystem Agent
      /delete\s+[\w\/\\\.-]+/i,
      /create\s+[\w\/\\\.-]+/i,
      /remove\s+[\w\/\\\.-]+/i
    ];
    
    return filePatterns.some(pattern => pattern.test(input));
  }

  isCodeGeneration(input) {
    const codePatterns = [
      /generate\s+(a\s+)?project/i,
      /create\s+(a\s+)?(react|vue|angular|express|flask|django)/i,
      /build\s+(a\s+)?website/i,
      /make\s+(a\s+)?web\s?app/i,
      /create\s+(a\s+)?landing\s?page/i,
      /generate\s+(a\s+)?(simple|basic)/i
    ];
    
    return codePatterns.some(pattern => pattern.test(input));
  }

  async handleDirectFileOperation(input, context) {
    try {
      // Parse the input to extract action and parameters
      let action, filePath, content = '';

      if (/create\s+(a\s+)?file\s+(.+?)(\s+with\s+(.+))?$/i.test(input)) {
        const match = input.match(/create\s+(a\s+)?file\s+(.+?)(\s+with\s+(.+))?$/i);
        action = 'create_file';
        filePath = match[2].trim();
        content = match[4] || '';
      } else if (/delete\s+(the\s+)?file\s+(.+)$/i.test(input)) {
        const match = input.match(/delete\s+(the\s+)?file\s+(.+)$/i);
        action = 'delete_file';
        filePath = match[2].trim();
      } else if (/read\s+(the\s+)?file\s+(.+)$/i.test(input)) {
        const match = input.match(/read\s+(the\s+)?file\s+(.+)$/i);
        action = 'read_file';
        filePath = match[2].trim();
      } else if (/list\s+(the\s+)?files/i.test(input)) {
        action = 'list_directory';
        filePath = '.';
      } else if (/create\s+(a\s+)?folder\s+(.+)$/i.test(input)) {
        const match = input.match(/create\s+(a\s+)?folder\s+(.+)$/i);
        action = 'create_folder';
        filePath = match[2].trim();
      }

      return await this.executeFileOperation(action, filePath, content);
    } catch (error) {
      return {
        success: false,
        response: `❌ File operation error: ${error.message}`
      };
    }
  }

  async handleDirectCodeGeneration(input, context) {
    try {
      console.log(chalk.blue('🚀 Starting code generation...'));
      
      const result = await this.codeGen.generateProject(input);
      
      return {
        success: result.success,
        data: result,
        response: result.success 
          ? `🎉 Project "${result.projectName}" created successfully!\n📁 Location: ${result.projectPath}\n📝 Files: ${result.files.length} files created`
          : `❌ Project generation failed: ${result.error}`
      };
    } catch (error) {
      return {
        success: false,
        response: `❌ Code generation error: ${error.message}`
      };
    }
  }

  async executeFileOperation(action, filePath, content = '') {
    switch (action) {
      case 'create_file':
        const createResult = await this.fileOps.createFile(filePath, content);
        return {
          success: createResult.success,
          data: createResult,
          response: createResult.success 
            ? `✅ File created: ${createResult.path}`
            : `❌ Failed to create file: ${createResult.error}`
        };

      case 'delete_file':
        const deleteResult = await this.fileOps.deleteFile(filePath);
        return {
          success: deleteResult.success,
          data: deleteResult,
          response: deleteResult.success 
            ? `🗑️ File deleted: ${deleteResult.path}`
            : `❌ Failed to delete file: ${deleteResult.error}`
        };

      case 'read_file':
        const readResult = await this.fileOps.readFile(filePath);
        return {
          success: readResult.success,
          data: readResult,
          response: readResult.success 
            ? `📖 File content:\n\`\`\`\n${readResult.content}\n\`\`\``
            : `❌ Failed to read file: ${readResult.error}`
        };

      case 'list_directory':
        const listResult = await this.fileOps.listDirectory(filePath);
        return {
          success: listResult.success,
          data: listResult,
          response: listResult.success 
            ? `📁 Directory contents:\n${listResult.items.map(item => 
                `${item.type === 'directory' ? '📂' : '📄'} ${item.name}`
              ).join('\n')}`
            : `❌ Failed to list directory: ${listResult.error}`
        };

      case 'create_folder':
        const folderResult = await this.fileOps.createFolder(filePath);
        return {
          success: folderResult.success,
          data: folderResult,
          response: folderResult.success 
            ? `📂 Folder created: ${folderResult.path}`
            : `❌ Failed to create folder: ${folderResult.error}`
        };

      default:
        return {
          success: false,
          response: `❌ Unknown file operation: ${action}`
        };
    }
  }

  async handleFileOperation(intent, input, context) {
    const { action, parameters } = intent;
    
    switch (action) {
      case 'create_file':
        if (!parameters.path) {
          return { success: false, response: "Please specify a file path." };
        }
        const createResult = await this.fileOps.createFile(
          parameters.path, 
          parameters.content || ''
        );
        return {
          success: createResult.success,
          data: createResult,
          response: createResult.success 
            ? `✅ File created: ${createResult.path}`
            : `❌ Failed to create file: ${createResult.error}`
        };

      case 'delete_file':
        if (!parameters.path) {
          return { success: false, response: "Please specify a file path to delete." };
        }
        const deleteResult = await this.fileOps.deleteFile(parameters.path);
        return {
          success: deleteResult.success,
          data: deleteResult,
          response: deleteResult.success 
            ? `🗑️ File deleted: ${deleteResult.path}`
            : `❌ Failed to delete file: ${deleteResult.error}`
        };

      case 'read_file':
        if (!parameters.path) {
          return { success: false, response: "Please specify a file path to read." };
        }
        const readResult = await this.fileOps.readFile(parameters.path);
        return {
          success: readResult.success,
          data: readResult,
          response: readResult.success 
            ? `📖 File content:\n\`\`\`\n${readResult.content}\n\`\`\``
            : `❌ Failed to read file: ${readResult.error}`
        };

      case 'list_directory':
        const listResult = await this.fileOps.listDirectory(parameters.path || '.');
        return {
          success: listResult.success,
          data: listResult,
          response: listResult.success 
            ? `📁 Directory contents:\n${listResult.items.map(item => 
                `${item.type === 'directory' ? '📂' : '📄'} ${item.name}`
              ).join('\n')}`
            : `❌ Failed to list directory: ${listResult.error}`
        };

      default:
        return await this.handleWithGroq(input, context);
    }
  }

  async handleSystemControl(intent, input, context) {
    const { action, parameters } = intent;

    switch (action) {
      case 'run_command':
        if (!parameters.command) {
          return { success: false, response: "Please specify a command to run." };
        }
        const cmdResult = await this.system.runCommand(parameters.command);
        return {
          success: cmdResult.success,
          data: cmdResult,
          response: cmdResult.success 
            ? `🔧 Command executed:\n\`\`\`\n${cmdResult.stdout}\n\`\`\``
            : `❌ Command failed: ${cmdResult.error}`
        };

      case 'open_app':
        if (!parameters.app) {
          return { success: false, response: "Please specify an application to open." };
        }
        const appResult = await this.system.openApplication(parameters.app);
        return {
          success: appResult.success,
          data: appResult,
          response: appResult.success 
            ? `🚀 Opened application: ${parameters.app}`
            : `❌ Failed to open application: ${appResult.error}`
        };

      case 'system_info':
        const infoResult = await this.system.getSystemInfo();
        return {
          success: infoResult.success,
          data: infoResult,
          response: infoResult.success 
            ? `💻 System Info:\n🖥️ Platform: ${infoResult.info.platform}\n💾 Memory: ${infoResult.info.formatted.memory.usage}\n⏱️ Uptime: ${infoResult.info.formatted.uptime}`
            : `❌ Failed to get system info: ${infoResult.error}`
        };

      default:
        return await this.handleWithGroq(input, context);
    }
  }

  async handleWebSearch(intent, input, context) {
    const { action, parameters } = intent;

    switch (action) {
      case 'weather':
        if (!parameters.location) {
          return { success: false, response: "Please specify a location for weather." };
        }
        const weatherResult = await this.web.getWeather(parameters.location);
        return {
          success: weatherResult.success,
          data: weatherResult,
          response: weatherResult.success 
            ? this.web.formatWeatherResponse(weatherResult)
            : `❌ Weather request failed: ${weatherResult.error}`
        };

      case 'news':
        const newsResult = await this.web.getNews(
          parameters.category || 'general',
          parameters.country || 'us',
          parameters.query
        );
        return {
          success: newsResult.success,
          data: newsResult,
          response: newsResult.success 
            ? `📰 Latest News:\n${newsResult.articles.slice(0, 5).map((article, i) => 
                `${i + 1}. **${article.title}**\n   ${article.description}\n   Source: ${article.source}`
              ).join('\n\n')}`
            : `❌ News request failed: ${newsResult.error}`
        };

      case 'wikipedia':
        if (!parameters.query) {
          return { success: false, response: "Please specify a search query for Wikipedia." };
        }
        const wikiResult = await this.web.searchWikipedia(parameters.query);
        return {
          success: wikiResult.success,
          data: wikiResult,
          response: wikiResult.success 
            ? `📚 Wikipedia Results:\n**${wikiResult.results[0]?.title}**\n${wikiResult.results[0]?.content?.substring(0, 500)}...\n\n[Read more](${wikiResult.results[0]?.url})`
            : `❌ Wikipedia search failed: ${wikiResult.error}`
        };

      case 'youtube':
        if (!parameters.query) {
          return { success: false, response: "Please specify a search query for YouTube." };
        }
        const youtubeResult = await this.web.searchYouTube(parameters.query);
        return {
          success: youtubeResult.success,
          data: youtubeResult,
          response: youtubeResult.success 
            ? `🎥 YouTube Results:\n${youtubeResult.videos.slice(0, 3).map((video, i) => 
                `${i + 1}. **${video.title}**\n   Channel: ${video.channelTitle}\n   [Watch](${video.url})`
              ).join('\n\n')}`
            : `❌ YouTube search failed: ${youtubeResult.error}`
        };

      default:
        return await this.handleWithGroq(input, context);
    }
  }

  async handleCodeGeneration(intent, input, context) {
    const { action, parameters } = intent;

    switch (action) {
      case 'generate_project':
        if (!parameters.description) {
          return { success: false, response: "Please provide a project description." };
        }
        const projectResult = await this.codeGen.generateProject(
          parameters.description,
          parameters.name
        );
        return {
          success: projectResult.success,
          data: projectResult,
          response: projectResult.success 
            ? `🎉 Project "${projectResult.projectName}" created successfully!\n📁 Location: ${projectResult.projectPath}\n📝 Files: ${projectResult.files.length} files created`
            : `❌ Project generation failed: ${projectResult.error}`
        };

      case 'list_projects':
        const listResult = await this.codeGen.listProjects();
        return {
          success: listResult.success,
          data: listResult,
          response: listResult.success 
            ? `📋 Projects:\n${listResult.projects.map((project, i) => 
                `${i + 1}. **${project.name}**\n   📁 ${project.path}\n   📅 Modified: ${project.modified.toLocaleDateString()}`
              ).join('\n\n')}`
            : `❌ Failed to list projects: ${listResult.error}`
        };

      default:
        return await this.handleWithGroq(input, context);
    }
  }

  async handleConversation(intent, input, context) {
    return await this.handleWithGroq(input, context);
  }

  async handleWithGroq(input, context) {
    try {
      const response = await this.groq.chat(input);
      return {
        success: true,
        response: response,
        conversational: true
      };
    } catch (error) {
      return {
        success: false,
        response: "I'm having trouble processing that request right now. Please try again.",
        error: error.message
      };
    }
  }

  async handleGeneral(input, context) {
    // Check for special commands
    const lowerInput = input.toLowerCase().trim();

    if (lowerInput === 'help' || lowerInput === 'commands') {
      return {
        success: true,
        response: this.getHelpMessage(),
        special: true
      };
    }

    if (lowerInput === 'status') {
      return {
        success: true,
        response: this.getStatusMessage(),
        special: true
      };
    }

    if (lowerInput.startsWith('safety ')) {
      return await this.handleSafetyCommand(lowerInput.substring(7));
    }

    if (lowerInput.startsWith('voice ')) {
      return await this.handleVoiceCommand(lowerInput.substring(6));
    }

    // Default to conversational AI
    return await this.handleWithGroq(input, context);
  }

  async handleSafetyCommand(subCommand) {
    switch (subCommand.trim()) {
      case 'on':
      case 'enable':
        this.safety.enableSafetyMode();
        return { success: true, response: "✅ Safety mode enabled" };
      
      case 'off':
      case 'disable':
        this.safety.disableSafetyMode();
        return { success: true, response: "⚠️ Safety mode disabled" };
      
      case 'status':
        const status = this.safety.getSafetyStatus();
        return { 
          success: true, 
          response: `🔒 Safety Status:\n- Confirm destructive: ${status.confirmDestructive ? 'Yes' : 'No'}\n- Dangerous operations tracked: ${status.dangerousOperations}`
        };
      
      default:
        return { success: false, response: "Usage: safety [on|off|status]" };
    }
  }

  async handleVoiceCommand(subCommand) {
    const parts = subCommand.trim().split(' ');
    const command = parts[0];
    
    switch (command) {
      case 'status':
        const status = this.voice.getVoiceStatus();
        return { 
          success: true, 
          response: `🎤 Voice Status:\n- Enabled: ${status.enabled ? 'Yes' : 'No'}\n- Engine: ${status.ttsEngine}\n- Listening: ${status.isListening ? 'Yes' : 'No'}\n- Wake word: "${status.wakeWord}"\n- STT Available: ${status.sttAvailable ? 'Yes' : 'No'}\n- Speed: ${status.settings.speed} wpm\n- Voice: ${status.settings.voice}\n- Pitch: ${status.settings.pitch}`
        };
      
      case 'test':
        const testText = parts.slice(1).join(' ') || "This is a voice test";
        const testResult = await this.voice.testVoice(testText);
        return {
          success: testResult.success,
          response: testResult.success ? 
            `✅ Voice test completed: "${testResult.text}"` : 
            `❌ Voice test failed: ${testResult.error}`
        };
      
      case 'speed':
        const speed = parseInt(parts[1]);
        if (speed >= 80 && speed <= 400) {
          this.voice.setVoiceSettings({ speed });
          return { success: true, response: `🔧 Voice speed set to ${speed} words per minute` };
        } else {
          return { success: false, response: "❌ Speed must be between 80 and 400 wpm" };
        }
      
      case 'pitch':
        const pitch = parseInt(parts[1]);
        if (pitch >= 0 && pitch <= 99) {
          this.voice.setVoiceSettings({ pitch });
          return { success: true, response: `🔧 Voice pitch set to ${pitch}` };
        } else {
          return { success: false, response: "❌ Pitch must be between 0 and 99" };
        }
      
      case 'volume':
        const amplitude = parseInt(parts[1]);
        if (amplitude >= 0 && amplitude <= 200) {
          this.voice.setVoiceSettings({ amplitude });
          return { success: true, response: `🔧 Voice volume set to ${amplitude}` };
        } else {
          return { success: false, response: "❌ Volume must be between 0 and 200" };
        }
      
      case 'start':
        if (!this.voice.isListening) {
          return { success: true, response: "🎤 Voice listening started (implementation needed)" };
        } else {
          return { success: true, response: "🎤 Voice is already listening" };
        }
      
      case 'stop':
        this.voice.stopListening();
        return { success: true, response: "🔇 Voice listening stopped" };
      
      default:
        return { 
          success: false, 
          response: `Usage: voice [status|test|speed <80-400>|pitch <0-99>|volume <0-200>|start|stop]\nExample: voice test hello world` 
        };
    }
  }

  getHelpMessage() {
    return `🤖 **Jarvis-X Commands**

**File Operations:**
- "Create a file called example.txt with content hello world"
- "Delete the file example.txt"
- "Read the contents of README.md"
- "List files in the current directory"

**System Control:**
- "Run the command 'ls -la'"
- "Open Visual Studio Code"
- "Show system information"

**Web & APIs:**
- "What's the weather in New York?"
- "Show me the latest tech news"
- "Search Wikipedia for artificial intelligence"
- "Find videos about Node.js on YouTube"

**Code Generation:**
- "Create a React landing page project"
- "Generate a simple Python calculator"
- "List my generated projects"

**Special Commands:**
- help/commands - Show this help
- status - Show system status
- safety [on|off|status] - Control safety mode
- voice [status|test|speed|pitch|volume] - Control voice interface
  - voice test [text] - Test voice with optional text
  - voice speed <80-400> - Set speech speed
  - voice pitch <0-99> - Set voice pitch
  - voice volume <0-200> - Set voice volume

**General:**
Just talk to me naturally! I can understand and respond to conversational requests.`;
  }

  getStatusMessage() {
    const safetyStatus = this.safety.getSafetyStatus();
    const voiceStatus = this.voice.getVoiceStatus();
    
    return `📊 **Jarvis-X Status**

**Core Systems:**
- Groq AI: ${config.groq.apiKey ? '✅ Connected' : '❌ No API Key'}
- File Operations: ✅ Active
- System Control: ✅ Active

**API Services:**
- Weather: ${config.openweather.apiKey ? '✅ Configured' : '⚠️ Not configured'}
- News: ${config.news.apiKey ? '✅ Configured' : '⚠️ Not configured'}
- YouTube: ${config.youtube.apiKey ? '✅ Configured' : '⚠️ Not configured'}

**Voice Interface:**
- Enabled: ${voiceStatus.enabled ? '✅ Yes' : '❌ No'}
- Engine: ${voiceStatus.ttsEngine || 'Unknown'}
- Listening: ${voiceStatus.isListening ? '✅ Active' : '⚠️ Inactive'}
- STT Available: ${voiceStatus.sttAvailable ? '✅ Yes' : '❌ No'}
- Speed: ${voiceStatus.settings?.speed || 'Unknown'} wpm
- Voice: ${voiceStatus.settings?.voice || 'Unknown'}
- Pitch: ${voiceStatus.settings?.pitch || 'Unknown'}

**Safety:**
- Mode: ${safetyStatus.confirmDestructive ? '🔒 Enabled' : '⚠️ Disabled'}

**Workspace:**
- Path: ${config.workspace.defaultPath}
- Projects Directory: ${this.codeGen.projectsDir}`;
  }
}

export default CommandRouter;
