import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import os from 'os';
import chalk from 'chalk';
import { config } from '../core/config.js';

const execPromise = promisify(exec);

class SystemControl {
  constructor() {
    this.allowedCommands = config.system.allowedCommands || [];
    this.maxTimeout = config.system.maxCommandTimeout || 30000;
  }

  isCommandAllowed(command) {
    if (this.allowedCommands.length === 0) return true; // If no restrictions, allow all
    
    const baseCommand = command.split(' ')[0];
    return this.allowedCommands.includes(baseCommand) || 
           this.allowedCommands.some(allowed => command.startsWith(allowed));
  }

  sanitizeCommand(command) {
    // Basic sanitization - remove potentially dangerous patterns
    const dangerous = ['rm -rf /', 'sudo rm', ':(){ :|:& };:', 'chmod 777', 'dd if='];
    
    for (const pattern of dangerous) {
      if (command.includes(pattern)) {
        throw new Error(`Command contains potentially dangerous pattern: ${pattern}`);
      }
    }
    
    return command.trim();
  }

  async runCommand(command, options = {}) {
    try {
      const sanitizedCommand = this.sanitizeCommand(command);
      
      if (!this.isCommandAllowed(sanitizedCommand)) {
        throw new Error(`Command not allowed: ${command}. Allowed commands: ${this.allowedCommands.join(', ')}`);
      }

      console.log(chalk.blue(`🔧 Executing: ${sanitizedCommand}`));
      
      const { stdout, stderr } = await execPromise(sanitizedCommand, {
        timeout: options.timeout || this.maxTimeout,
        cwd: options.cwd || process.cwd(),
        encoding: 'utf8'
      });
      
      const result = {
        success: true,
        command: sanitizedCommand,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        exitCode: 0
      };
      
      if (result.stdout) {
        console.log(chalk.green('Output:'), result.stdout);
      }
      if (result.stderr) {
        console.log(chalk.yellow('Warnings:'), result.stderr);
      }
      
      return result;
    } catch (error) {
      const result = {
        success: false,
        command,
        error: error.message,
        exitCode: error.code || 1,
        stdout: error.stdout || '',
        stderr: error.stderr || ''
      };
      
      console.error(chalk.red(`❌ Command failed: ${error.message}`));
      return result;
    }
  }

  async openApplication(appName) {
    try {
      let command;
      const platform = os.platform();
      
      switch (platform) {
        case 'darwin': // macOS
          command = `open -a "${appName}"`;
          break;
        case 'win32': // Windows
          command = `start "${appName}"`;
          break;
        case 'linux': // Linux
          command = `xdg-open "${appName}" || gnome-open "${appName}" || kde-open "${appName}"`;
          break;
        default:
          throw new Error(`Unsupported platform: ${platform}`);
      }
      
      console.log(chalk.blue(`🚀 Opening application: ${appName}`));
      const result = await this.runCommand(command);
      
      if (result.success) {
        console.log(chalk.green(`✅ Successfully opened ${appName}`));
      }
      
      return result;
    } catch (error) {
      console.error(chalk.red(`❌ Failed to open application: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async getSystemInfo() {
    try {
      const info = {
        platform: os.platform(),
        arch: os.arch(),
        hostname: os.hostname(),
        uptime: os.uptime(),
        totalMemory: os.totalmem(),
        freeMemory: os.freemem(),
        cpus: os.cpus(),
        networkInterfaces: os.networkInterfaces(),
        userInfo: os.userInfo(),
        loadAverage: os.loadavg(),
        nodeVersion: process.version,
        pid: process.pid
      };
      
      // Add formatted versions for better readability
      info.formatted = {
        uptime: this.formatUptime(info.uptime),
        memory: {
          total: this.formatBytes(info.totalMemory),
          free: this.formatBytes(info.freeMemory),
          used: this.formatBytes(info.totalMemory - info.freeMemory),
          usage: ((info.totalMemory - info.freeMemory) / info.totalMemory * 100).toFixed(1) + '%'
        },
        cpu: {
          count: info.cpus.length,
          model: info.cpus[0]?.model || 'Unknown',
          speed: info.cpus[0]?.speed || 0
        }
      };
      
      console.log(chalk.blue('💻 System Information Retrieved'));
      return { success: true, info };
    } catch (error) {
      console.error(chalk.red(`❌ Failed to get system info: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async getProcessList() {
    try {
      const platform = os.platform();
      let command;
      
      switch (platform) {
        case 'darwin':
        case 'linux':
          command = 'ps aux';
          break;
        case 'win32':
          command = 'tasklist';
          break;
        default:
          throw new Error(`Unsupported platform: ${platform}`);
      }
      
      const result = await this.runCommand(command);
      
      if (result.success) {
        console.log(chalk.blue('📋 Process list retrieved'));
      }
      
      return result;
    } catch (error) {
      console.error(chalk.red(`❌ Failed to get process list: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async killProcess(pid) {
    try {
      const platform = os.platform();
      let command;
      
      switch (platform) {
        case 'darwin':
        case 'linux':
          command = `kill ${pid}`;
          break;
        case 'win32':
          command = `taskkill /PID ${pid} /F`;
          break;
        default:
          throw new Error(`Unsupported platform: ${platform}`);
      }
      
      console.log(chalk.yellow(`⚠️ Killing process: ${pid}`));
      const result = await this.runCommand(command);
      
      if (result.success) {
        console.log(chalk.green(`✅ Process ${pid} terminated`));
      }
      
      return result;
    } catch (error) {
      console.error(chalk.red(`❌ Failed to kill process: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  formatUptime(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    return `${days}d ${hours}h ${minutes}m ${secs}s`;
  }

  formatBytes(bytes) {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(2)} ${units[unitIndex]}`;
  }

  async getDiskUsage() {
    try {
      const platform = os.platform();
      let command;
      
      switch (platform) {
        case 'darwin':
        case 'linux':
          command = 'df -h';
          break;
        case 'win32':
          command = 'wmic logicaldisk get size,freespace,caption';
          break;
        default:
          throw new Error(`Unsupported platform: ${platform}`);
      }
      
      const result = await this.runCommand(command);
      
      if (result.success) {
        console.log(chalk.blue('💾 Disk usage retrieved'));
      }
      
      return result;
    } catch (error) {
      console.error(chalk.red(`❌ Failed to get disk usage: ${error.message}`));
      return { success: false, error: error.message };
    }
  }
}

export default SystemControl;
