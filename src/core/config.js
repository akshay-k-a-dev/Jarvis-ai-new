import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export const config = {
  // API Keys
  groq: {
    apiKey: process.env.GROQ_API_KEY,
    model: "llama-3.1-8b-instant"
  },
  
  openweather: {
    apiKey: process.env.OPENWEATHER_API_KEY,
    baseUrl: "http://api.openweathermap.org/data/2.5"
  },
  
  news: {
    apiKey: process.env.NEWS_API_KEY,
    baseUrl: "https://newsapi.org/v2"
  },
  
  youtube: {
    apiKey: process.env.YOUTUBE_API_KEY,
    baseUrl: "https://www.googleapis.com/youtube/v3"
  },
  
  // Email configuration
  email: {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT) || 587,
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  
  // Voice settings
  voice: {
    enabled: process.env.VOICE_ENABLED === 'true',
    wakeWord: process.env.WAKE_WORD || 'jarvis',
    ttsLanguage: process.env.TTS_LANGUAGE || 'en',
    sttProvider: 'openai' // or 'local'
  },
  
  // File system settings
  workspace: {
    defaultPath: join(process.cwd(), 'workspace'),
    maxFileSize: 10 * 1024 * 1024, // 10MB
    allowedExtensions: ['.txt', '.js', '.json', '.html', '.css', '.md', '.py', '.java', '.cpp', '.c', '.ts', '.jsx', '.tsx']
  },
  
  // System settings
  system: {
    confirmDestructive: true,
    maxCommandTimeout: 30000, // 30 seconds
    allowedCommands: ['ls', 'pwd', 'whoami', 'date', 'uptime', 'free', 'df', 'ps']
  },
  
  // Application settings
  app: {
    name: 'Jarvis-X',
    version: '1.0.0',
    debug: process.env.NODE_ENV === 'development'
  }
};

// Validate required configuration
export function validateConfig() {
  const required = [
    { key: 'GROQ_API_KEY', value: config.groq.apiKey, name: 'Groq API Key' }
  ];
  
  const missing = required.filter(item => !item.value);
  
  if (missing.length > 0) {
    console.error('❌ Missing required configuration:');
    missing.forEach(item => {
      console.error(`   - ${item.name} (${item.key})`);
    });
    console.error('\nPlease check your .env file or environment variables.');
    return false;
  }
  
  return true;
}

export default config;
