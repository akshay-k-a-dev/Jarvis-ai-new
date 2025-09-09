import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import say from 'say';
import recorder from 'node-record-lpcm16';
import { config } from '../core/config.js';

const execPromise = promisify(exec);

class VoiceInterface {
  constructor() {
    this.isListening = false;
    this.wakeWord = config.voice.wakeWord.toLowerCase();
    this.audioDir = './audio_temp';
    this.currentRecording = null;
    this.voiceEnabled = config.voice.enabled;
    
    // Voice settings
    this.voiceSettings = {
      speed: 140,        // Words per minute
      voice: 'en+f3',    // English female variant 3
      pitch: 50,         // 0-99
      amplitude: 150,    // 0-200
      wordGap: 5         // Gap between words in 10ms units
    };
    
    this.ensureAudioDirectory();
    
    // Check if system TTS is available (async)
    this.initializeCapabilities();
  }

  ensureAudioDirectory() {
    if (!fs.existsSync(this.audioDir)) {
      fs.mkdirSync(this.audioDir, { recursive: true });
    }
  }

  async initializeCapabilities() {
    // Initialize capabilities flags
    this.ttsEngine = 'node-say';
    this.sttAvailable = false;
    
    // Run this async to avoid blocking the main thread
    setImmediate(async () => {
      await this.checkSystemCapabilities();
    });
  }

  async checkSystemCapabilities() {
    if (this.capabilitiesChecked) return; // Prevent duplicate checks
    this.capabilitiesChecked = true;
    
    try {
      // Check if espeak is available (Linux)
      const espeakResult = await execPromise('which espeak');
      this.ttsEngine = 'espeak';
      console.log(chalk.green('✅ Found espeak for TTS'));
      
      // Get espeak version and voices
      try {
        const versionResult = await execPromise('espeak --version');
        console.log(chalk.blue('🔊 espeak version:'), versionResult.stdout.split('\n')[0]);
        
        // List available voices
        const voicesResult = await execPromise('espeak --voices=en');
        const voices = voicesResult.stdout.split('\n').slice(1, 4); // Get first 3 voices
        console.log(chalk.blue('🎵 Available voices:'), voices.filter(v => v.trim()).map(v => v.split(/\s+/)[1]).join(', '));
      } catch (voiceError) {
        console.log(chalk.yellow('⚠️ Could not get espeak voice info'));
      }
      
    } catch (error) {
      try {
        // Check if say is available (macOS)
        await execPromise('which say');
        this.ttsEngine = 'say';
        console.log(chalk.green('✅ Found say for TTS'));
      } catch (error2) {
        // Use node-say as fallback
        this.ttsEngine = 'node-say';
        console.log(chalk.yellow('⚠️ Using node-say for TTS'));
      }
    }

      // Check for speech recognition
      try {
        await execPromise('which arecord');
        this.sttAvailable = true;
        console.log(chalk.green('✅ Found arecord for audio recording'));
      } catch (error) {
        try {
          await execPromise('which sox');
          this.sttAvailable = true;
          console.log(chalk.green('✅ Found sox for audio recording'));
        } catch (error2) {
          this.sttAvailable = false;
          console.log(chalk.yellow('⚠️ No audio recording tools found'));
        }
      }
  }

  async textToSpeech(text, options = {}) {
    try {
      if (!this.voiceEnabled) {
        console.log(chalk.blue('🔇 Voice disabled, text output:'), text);
        return { success: true, text };
      }

      console.log(chalk.blue('🗣️ Converting text to speech...'));
      
      // Clean text for speech
      const cleanText = text.replace(/[*_`#\[\]]/g, '').substring(0, 500);

      return new Promise((resolve, reject) => {
        if (this.ttsEngine === 'espeak') {
          // Use espeak for Linux with configured settings
          const espeakArgs = [
            '-s', this.voiceSettings.speed.toString(),
            '-v', this.voiceSettings.voice,
            '-p', this.voiceSettings.pitch.toString(),
            '-a', this.voiceSettings.amplitude.toString(),
            '-g', this.voiceSettings.wordGap.toString()
          ];
          
          console.log(chalk.blue('🔊 Speaking with espeak:'), cleanText.substring(0, 50) + '...');
          const espeak = spawn('espeak', [...espeakArgs, cleanText]);
          
          espeak.on('close', (code) => {
            if (code === 0) {
              console.log(chalk.green('✅ Text spoken successfully via espeak'));
              resolve({ success: true, text: cleanText, engine: 'espeak' });
            } else {
              console.error(chalk.red('❌ TTS Error: espeak failed with code'), code);
              resolve({ success: false, error: `espeak failed with code ${code}` });
            }
          });

          espeak.stderr.on('data', (data) => {
            console.warn(chalk.yellow('⚠️ espeak warning:'), data.toString());
          });

          espeak.on('error', (err) => {
            console.error(chalk.red('❌ TTS Error:'), err.message);
            resolve({ success: false, error: err.message });
          });

        } else if (this.ttsEngine === 'say') {
          // Use say for macOS
          const sayProcess = spawn('say', [cleanText]);
          
          sayProcess.on('close', (code) => {
            if (code === 0) {
              console.log(chalk.green('✅ Text spoken successfully'));
              resolve({ success: true, text: cleanText });
            } else {
              console.error(chalk.red('❌ TTS Error: say failed'));
              resolve({ success: false, error: 'say failed' });
            }
          });

        } else {
          // Use node-say as fallback
          say.speak(cleanText, null, 1.0, (err) => {
            if (err) {
              console.error(chalk.red('❌ TTS Error:'), err.message);
              resolve({ success: false, error: err.message });
            } else {
              console.log(chalk.green('✅ Text spoken successfully'));
              resolve({ success: true, text: cleanText });
            }
          });
        }
      });

    } catch (error) {
      console.error(chalk.red('❌ TTS failed:'), error.message);
      return { success: false, error: error.message };
    }
  }

  async speechToText(audioFilePath) {
    try {
      console.log(chalk.blue('👂 Converting speech to text...'));

      // Simple pattern matching for basic voice commands
      // In a real implementation, you could use offline STT like vosk or pocketsphinx
      
      // For now, we'll simulate basic voice recognition
      console.log(chalk.yellow('⚠️ Using simulated speech recognition'));
      console.log(chalk.gray('In a production setup, integrate offline STT like Vosk'));
      
      // Return a placeholder that indicates voice input was received
      return { 
        success: true, 
        text: "voice command received", 
        simulated: true 
      };
    } catch (error) {
      console.error(chalk.red('❌ STT failed:'), error.message);
      return { success: false, error: error.message };
    }
  }

  async recordAudio(duration = 5000) {
    return new Promise((resolve, reject) => {
      const audioFileName = `recording_${Date.now()}.wav`;
      const audioPath = path.join(this.audioDir, audioFileName);

      console.log(chalk.blue(`🎤 Recording audio for ${duration/1000} seconds...`));

      // Use arecord on Linux, rec on macOS, or other platform-specific tools
      let command, args;
      const platform = process.platform;

      if (platform === 'linux') {
        command = 'arecord';
        args = [
          '-f', 'cd',
          '-t', 'wav',
          '-D', 'default',
          '-d', (duration/1000).toString(),
          audioPath
        ];
      } else if (platform === 'darwin') {
        command = 'rec';
        args = [
          '-n',
          '-d', (duration/1000).toString(),
          audioPath
        ];
      } else {
        reject(new Error(`Recording not supported on ${platform}`));
        return;
      }

      const recorder = spawn(command, args);

      recorder.on('close', (code) => {
        if (code === 0 && fs.existsSync(audioPath)) {
          console.log(chalk.green('✅ Audio recorded successfully'));
          resolve({ success: true, audioPath });
        } else {
          console.error(chalk.red('❌ Recording failed'));
          resolve({ success: false, error: 'Recording failed' });
        }
      });

      recorder.on('error', (err) => {
        console.error(chalk.red('❌ Recording error:'), err.message);
        resolve({ success: false, error: err.message });
      });
    });
  }

  detectWakeWord(text) {
    const normalizedText = text.toLowerCase().trim();
    return normalizedText.includes(this.wakeWord);
  }

  async startContinuousListening(onWakeWordDetected, onSpeechRecognized) {
    if (this.isListening) {
      console.log(chalk.yellow('⚠️ Already listening for wake word'));
      return;
    }

    this.isListening = true;
    console.log(chalk.blue(`👂 Listening for wake word: "${this.wakeWord}"`));

    while (this.isListening) {
      try {
        // Record audio in chunks
        const recording = await this.recordAudio(3000); // 3 second chunks
        
        if (recording.success) {
          const transcription = await this.speechToText(recording.audioPath);
          
          // Clean up recording file
          if (fs.existsSync(recording.audioPath)) {
            fs.unlinkSync(recording.audioPath);
          }

          if (transcription.success) {
            console.log(chalk.gray(`Heard: "${transcription.text}"`));
            
            if (this.detectWakeWord(transcription.text)) {
              console.log(chalk.green(`🎯 Wake word detected: "${this.wakeWord}"`));
              
              if (onWakeWordDetected) {
                await onWakeWordDetected();
              }

              // Listen for command after wake word
              await this.listenForCommand(onSpeechRecognized);
            }
          }
        }

        // Small delay between recordings
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        console.error(chalk.red('❌ Listening error:'), error.message);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
  }

  async listenForCommand(onSpeechRecognized, timeout = 10000) {
    try {
      console.log(chalk.blue('👂 Listening for command...'));
      
      const recording = await this.recordAudio(timeout);
      
      if (recording.success) {
        const transcription = await this.speechToText(recording.audioPath);
        
        // Clean up recording file
        if (fs.existsSync(recording.audioPath)) {
          fs.unlinkSync(recording.audioPath);
        }

        if (transcription.success && transcription.text) {
          console.log(chalk.green('🎤 Command received:'), transcription.text);
          
          if (onSpeechRecognized) {
            await onSpeechRecognized(transcription.text);
          }
          
          return transcription;
        }
      }
      
      console.log(chalk.yellow('⚠️ No command detected'));
      return { success: false, error: 'No command detected' };
    } catch (error) {
      console.error(chalk.red('❌ Command listening failed:'), error.message);
      return { success: false, error: error.message };
    }
  }

  stopListening() {
    this.isListening = false;
    console.log(chalk.yellow('🔇 Stopped listening'));
  }

  async playSystemSound(type = 'notification') {
    try {
      const sounds = {
        notification: 'Notification received.',
        confirmation: 'Action confirmed.',
        error: 'Error occurred.',
        startup: 'Jarvis-X activated.',
        shutdown: 'Jarvis-X deactivated.'
      };

      const text = sounds[type] || sounds.notification;
      await this.textToSpeech(text);
    } catch (error) {
      console.error(chalk.red('❌ System sound failed:'), error.message);
    }
  }

  cleanup() {
    try {
      // Clean up temporary audio files
      if (fs.existsSync(this.audioDir)) {
        const files = fs.readdirSync(this.audioDir);
        files.forEach(file => {
          const filePath = path.join(this.audioDir, file);
          try {
            fs.unlinkSync(filePath);
          } catch (err) {
            console.warn(chalk.yellow('⚠️ Failed to clean up:'), filePath);
          }
        });
      }
      console.log(chalk.green('✅ Voice interface cleaned up'));
    } catch (error) {
      console.warn(chalk.yellow('⚠️ Cleanup warning:'), error.message);
    }
  }

  setVoiceSettings(settings) {
    if (settings.speed !== undefined && settings.speed >= 80 && settings.speed <= 400) {
      this.voiceSettings.speed = settings.speed;
    }
    if (settings.voice !== undefined) {
      this.voiceSettings.voice = settings.voice;
    }
    if (settings.pitch !== undefined && settings.pitch >= 0 && settings.pitch <= 99) {
      this.voiceSettings.pitch = settings.pitch;
    }
    if (settings.amplitude !== undefined && settings.amplitude >= 0 && settings.amplitude <= 200) {
      this.voiceSettings.amplitude = settings.amplitude;
    }
    if (settings.wordGap !== undefined && settings.wordGap >= 0 && settings.wordGap <= 10) {
      this.voiceSettings.wordGap = settings.wordGap;
    }
    
    console.log(chalk.green('✅ Voice settings updated:'), this.voiceSettings);
  }

  async testVoice(testText = "Hello, I am Jarvis X, your AI assistant") {
    console.log(chalk.blue('🎵 Testing voice with current settings...'));
    return await this.textToSpeech(testText);
  }

  getVoiceStatus() {
    return {
      enabled: this.voiceEnabled,
      isListening: this.isListening,
      wakeWord: this.wakeWord,
      ttsEngine: this.ttsEngine,
      sttAvailable: this.sttAvailable,
      audioDir: this.audioDir,
      settings: this.voiceSettings
    };
  }
}

export default VoiceInterface;
