#!/usr/bin/env node

import { createInterface } from 'readline';
import chalk from 'chalk';
import ora from 'ora';
import figlet from 'figlet';
import { config, validateConfig } from './src/core/config.js';
import CommandRouter from './src/utils/command-router.js';
import VoiceInterface from './src/skills/voice-interface.js';

class JarvisX {
  constructor() {
    this.router = null;
    this.voice = null;
    this.rl = null;
    this.isVoiceMode = false;
    this.isRunning = false;
  }

  async initialize() {
    try {
      // Show splash screen
      this.showSplash();

      // Validate configuration
      if (!validateConfig()) {
        console.log(chalk.red('\n❌ Configuration validation failed. Please check your .env file.'));
        console.log(chalk.yellow('Copy .env.example to .env and fill in your API keys.\n'));
        process.exit(1);
      }

      // Initialize components
      console.log(chalk.blue('🔧 Initializing Jarvis-X components...'));
      const spinner = ora('Loading AI systems...').start();

      this.router = new CommandRouter();
      this.voice = new VoiceInterface();

      spinner.succeed('AI systems loaded successfully');
      
      console.log(chalk.blue('🎤 Voice interface ready'));

      // Setup readline interface
      this.rl = createInterface({
        input: process.stdin,
        output: process.stdout,
        prompt: chalk.cyan('jarvis> '),
        terminal: true,
        historySize: 100,
        removeHistoryDuplicates: true
      });

      // Setup event handlers
      this.setupEventHandlers();

      console.log(chalk.green('✅ Jarvis-X initialized successfully'));
      console.log(chalk.yellow('💡 Type "help" for available commands or just chat naturally!'));
      console.log(chalk.gray('    Type "exit" to quit or "voice" to toggle voice mode\n'));

      return true;
    } catch (error) {
      console.error(chalk.red('❌ Initialization failed:'), error.message);
      return false;
    }
  }

  showSplash() {
    console.clear();
    
    try {
      const logo = figlet.textSync('JARVIS-X', {
        font: 'ANSI Shadow',
        horizontalLayout: 'fitted'
      });
      console.log(chalk.cyan(logo));
    } catch (error) {
      console.log(chalk.cyan.bold('\n======== JARVIS-X ========'));
    }
    
    console.log(chalk.blue('AI Personal Assistant powered by Groq'));
    console.log(chalk.gray(`Version ${config.app.version}\n`));
  }

  setupEventHandlers() {
    // Handle user input
    this.rl.on('line', async (input) => {
      try {
        await this.processInput(input.trim());
      } catch (error) {
        console.error(chalk.red('❌ Error processing input:'), error.message);
      } finally {
        if (this.isRunning) {
          this.rl.prompt();
        }
      }
    });

    // Handle Ctrl+C
    this.rl.on('SIGINT', () => {
      this.shutdown();
    });

    // Handle readline close (only on explicit user action)
    // Commenting out automatic close handler to prevent premature shutdown
    // this.rl.on('close', () => {
    //   if (this.isRunning) {
    //     console.log(chalk.yellow('\n👋 Goodbye!'));
    //     this.isRunning = false;
    //     process.exit(0);
    //   }
    // });

    // Handle application exit
    process.on('exit', () => {
      if (this.isRunning) {
        this.cleanup();
      }
    });

    process.on('SIGINT', () => {
      this.shutdown();
    });

    process.on('SIGTERM', () => {
      this.shutdown();
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      console.warn(chalk.yellow('⚠️ Unhandled promise rejection:'), reason);
      // Don't exit on unhandled rejection, just log it
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      console.error(chalk.red('❌ Uncaught exception:'), error.message);
      console.error(error.stack);
      // Don't exit immediately, try to shutdown gracefully
      setTimeout(() => {
        this.shutdown();
      }, 1000);
    });
  }

  async processInput(input) {
    if (!input) {
      return;
    }

    // Handle special commands
    if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit') {
      this.shutdown();
      return;
    }

    if (input.toLowerCase() === 'clear') {
      console.clear();
      this.showSplash();
      return;
    }

    if (input.toLowerCase() === 'voice') {
      await this.toggleVoiceMode();
      return;
    }

    try {
      // Show thinking indicator
      const spinner = ora('Processing...').start();

      // Process the command
      const result = await this.router.processCommand(input);

      spinner.stop();

      // Handle the response
      if (result.success) {
        console.log(chalk.green('\n✅'), result.response);
        
        // Speak response if voice mode is enabled
        if (this.isVoiceMode) {
          await this.voice.textToSpeech(result.response);
        }
      } else {
        console.log(chalk.red('\n❌'), result.response || result.error);
        
        if (this.isVoiceMode) {
          await this.voice.textToSpeech('Sorry, there was an error processing your request.');
        }
      }

      console.log(''); // Add spacing
    } catch (error) {
      console.error(chalk.red('\n❌ Error:'), error.message);
      console.log(''); // Add spacing
    }
  }

  async toggleVoiceMode() {
    this.isVoiceMode = !this.isVoiceMode;
    
    if (this.isVoiceMode) {
      console.log(chalk.blue('🎤 Voice mode enabled'));
      console.log(chalk.gray('You can now speak responses after each command'));
      await this.voice.textToSpeech('Voice mode activated');
    } else {
      console.log(chalk.blue('🔇 Voice mode disabled'));
      console.log(chalk.gray('Voice responses turned off'));
      this.voice.stopListening();
    }
  }

  async startVoiceListening() {
    if (!this.isVoiceMode) return;

    console.log(chalk.blue(`👂 Listening for wake word: "${this.voice.wakeWord}"`));
    console.log(chalk.gray('Say "Jarvis" followed by your command, or type "voice" to disable\n'));

    const onWakeWordDetected = async () => {
      console.log(chalk.green('🎯 Wake word detected! Listening for command...'));
      await this.voice.textToSpeech('How can I help you?');
    };

    const onSpeechRecognized = async (text) => {
      console.log(chalk.blue('🎤 Voice command:'), text);
      await this.processInput(text);
    };

    // Start continuous listening (this would run in background)
    // Note: This is a simplified implementation
    // In a real scenario, you'd want to handle this more robustly
    this.voice.startContinuousListening(onWakeWordDetected, onSpeechRecognized)
      .catch(error => {
        console.error(chalk.red('❌ Voice listening error:'), error.message);
        this.isVoiceMode = false;
      });
  }

  async start() {
    const initialized = await this.initialize();
    if (!initialized) {
      process.exit(1);
    }

    this.isRunning = true;
    
    // Keep the process alive
    this.keepAlive();
    
    // Start the main loop
    this.rl.prompt();
  }

  keepAlive() {
    // Keep the Node.js process alive by creating a persistent timer
    this.keepAliveTimer = setInterval(() => {
      // Do nothing, just keep the event loop active
      if (!this.isRunning) {
        clearInterval(this.keepAliveTimer);
      }
    }, 30000); // Check every 30 seconds
  }

  shutdown() {
    console.log(chalk.yellow('\n👋 Shutting down Jarvis-X...'));
    
    this.isRunning = false;
    this.isVoiceMode = false;
    
    // Clear the keepalive timer
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
    }
    
    if (this.voice) {
      this.voice.stopListening();
    }
    
    this.cleanup();
    
    console.log(chalk.green('✅ Jarvis-X shutdown complete'));
    process.exit(0);
  }

  cleanup() {
    try {
      // Temporarily disable voice cleanup to debug
      // if (this.voice) {
      //   this.voice.cleanup();
      // }
      
      if (this.rl) {
        this.rl.close();
      }
    } catch (error) {
      console.warn(chalk.yellow('⚠️ Cleanup warning:'), error.message);
    }
  }
}

// CLI Mode Detection and Startup
async function main() {
  try {
    // Check if running with specific flags
    const args = process.argv.slice(2);
    
    if (args.includes('--help') || args.includes('-h')) {
      showUsage();
      return;
    }

    if (args.includes('--version') || args.includes('-v')) {
      console.log(`Jarvis-X v${config.app.version}`);
      return;
    }

    if (args.includes('--config')) {
      showConfig();
      return;
    }

    // Start Jarvis-X
    const jarvis = new JarvisX();
    await jarvis.start();
  } catch (error) {
    console.error(chalk.red('❌ Fatal error:'), error.message);
    process.exit(1);
  }
}

function showUsage() {
  console.log(`
${chalk.cyan.bold('JARVIS-X')} - AI Personal Assistant

${chalk.yellow('Usage:')}
  jarvis-x                 Start interactive mode
  jarvis-x --help          Show this help
  jarvis-x --version       Show version
  jarvis-x --config        Show configuration status

${chalk.yellow('Interactive Commands:')}
  help                     Show available commands
  status                   Show system status
  voice                    Toggle voice mode
  safety [on|off|status]   Control safety mode
  clear                    Clear screen
  exit/quit                Exit application

${chalk.yellow('Examples:')}
  "What's the weather in London?"
  "Create a React project called my-app"
  "List files in the current directory"
  "Run the command 'npm --version'"

${chalk.yellow('Configuration:')}
  Copy .env.example to .env and configure your API keys:
  - GROQ_API_KEY (required)
  - OPENWEATHER_API_KEY (optional)
  - NEWS_API_KEY (optional)
  - OPENAI_API_KEY (optional, for voice features)
`);
}

function showConfig() {
  console.log(chalk.cyan.bold('Configuration Status:\n'));
  
  console.log('Required:');
  console.log(`  Groq API: ${config.groq.apiKey ? chalk.green('✅ Configured') : chalk.red('❌ Missing')}`);
  
  console.log('\nOptional:');
  console.log(`  OpenWeather: ${config.openweather.apiKey ? chalk.green('✅ Configured') : chalk.yellow('⚠️ Not configured')}`);
  console.log(`  News API: ${config.news.apiKey ? chalk.green('✅ Configured') : chalk.yellow('⚠️ Not configured')}`);
  console.log(`  YouTube API: ${config.youtube.apiKey ? chalk.green('✅ Configured') : chalk.yellow('⚠️ Not configured')}`);
  console.log(`  OpenAI (Voice): ${process.env.OPENAI_API_KEY ? chalk.green('✅ Configured') : chalk.yellow('⚠️ Not configured')}`);
  
  console.log('\nSettings:');
  console.log(`  Voice Enabled: ${config.voice.enabled ? chalk.green('Yes') : chalk.red('No')}`);
  console.log(`  Safety Mode: ${config.system.confirmDestructive ? chalk.green('Enabled') : chalk.yellow('Disabled')}`);
  console.log(`  Workspace: ${config.workspace.defaultPath}`);
}

// Add figlet as dependency if not already installed
try {
  await import('figlet');
} catch (error) {
  // Fallback if figlet is not available
  console.log(chalk.yellow('⚠️ Install figlet for better ASCII art: npm install figlet'));
}

// Start the application
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export default JarvisX;
