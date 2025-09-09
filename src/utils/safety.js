import inquirer from 'inquirer';
import chalk from 'chalk';
import fs from 'fs';
import path from 'path';
import { config } from '../core/config.js';

class SafetyManager {
  constructor() {
    this.confirmDestructive = config.system.confirmDestructive;
    this.dangerousOperations = [
      'delete',
      'remove',
      'kill',
      'format',
      'wipe',
      'destroy',
      'truncate',
      'drop'
    ];
  }

  isDestructiveOperation(operation, target = '') {
    const operationLower = operation.toLowerCase();
    const targetLower = target.toLowerCase();

    // Check for dangerous operation words
    const isDangerous = this.dangerousOperations.some(dangerous => 
      operationLower.includes(dangerous)
    );

    // Check for dangerous targets
    const dangerousTargets = [
      '/',
      '/home',
      '/usr',
      '/var',
      '/etc',
      'system32',
      'windows',
      'program files'
    ];

    const hasDangerousTarget = dangerousTargets.some(dangerous => 
      targetLower.includes(dangerous)
    );

    // Check for system files
    const systemFilePatterns = [
      /.*\.sys$/,
      /.*\.dll$/,
      /.*\/etc\/.*/,
      /.*\/usr\/bin\/.*/,
      /.*\/usr\/sbin\/.*/,
      /.*\/System32\/.*/
    ];

    const isSystemFile = systemFilePatterns.some(pattern => 
      pattern.test(targetLower)
    );

    return isDangerous || hasDangerousTarget || isSystemFile;
  }

  async confirmAction(operation, target, details = null) {
    if (!this.confirmDestructive) {
      return true; // Skip confirmation if disabled
    }

    console.log(chalk.yellow('⚠️  DESTRUCTIVE OPERATION DETECTED'));
    console.log(chalk.red(`Operation: ${operation}`));
    console.log(chalk.red(`Target: ${target}`));
    
    if (details) {
      console.log(chalk.red(`Details: ${details}`));
    }

    const answer = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirmed',
        message: chalk.yellow('Are you sure you want to proceed with this potentially destructive operation?'),
        default: false
      }
    ]);

    return answer.confirmed;
  }

  async confirmBatchOperation(operations) {
    if (!this.confirmDestructive || operations.length === 0) {
      return true;
    }

    console.log(chalk.yellow(`⚠️  BATCH OPERATION: ${operations.length} operations`));
    
    operations.forEach((op, index) => {
      console.log(chalk.red(`${index + 1}. ${op.operation} -> ${op.target}`));
    });

    const answer = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirmed',
        message: chalk.yellow(`Proceed with all ${operations.length} operations?`),
        default: false
      }
    ]);

    return answer.confirmed;
  }

  validatePath(filePath) {
    // Block access to dangerous system paths
    const blockedPaths = [
      '/usr/bin',
      '/usr/sbin',
      '/etc',
      '/proc',
      '/sys',
      '/dev',
      '/boot',
      '/root',
      'C:\\Windows\\System32',
      'C:\\Program Files',
      'C:\\Users\\All Users'
    ];

    for (const blocked of blockedPaths) {
      if (filePath.toLowerCase().startsWith(blocked.toLowerCase())) {
        throw new Error(`Access denied to system path: ${blocked}`);
      }
    }

    return true;
  }

  validateCommand(command) {
    // Block dangerous commands
    const blockedCommands = [
      'rm -rf /',
      'del /f /s /q C:\\',
      'format c:',
      'sudo rm -rf',
      'dd if=/dev/zero',
      'wipefs',
      'shred',
      'fdisk',
      'mkfs',
      ':(){ :|:& };:', // Fork bomb
      'chmod 777 /',
      'chown root:root /',
      'kill -9 -1'
    ];

    const commandLower = command.toLowerCase().trim();

    for (const blocked of blockedCommands) {
      if (commandLower.includes(blocked.toLowerCase())) {
        throw new Error(`Blocked dangerous command: ${blocked}`);
      }
    }

    // Warn about potentially dangerous patterns
    const warningPatterns = [
      /rm\s+-rf/,
      /del\s+\/[fs]/,
      /chmod\s+777/,
      /sudo\s+rm/,
      /dd\s+if=/,
      /kill\s+-9/
    ];

    for (const pattern of warningPatterns) {
      if (pattern.test(commandLower)) {
        console.warn(chalk.yellow(`⚠️  Warning: Potentially dangerous command pattern detected`));
        break;
      }
    }

    return true;
  }

  sanitizeInput(input) {
    // Remove dangerous characters and patterns
    let sanitized = input.toString().trim();

    // Remove control characters except newlines and tabs
    sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

    // Escape shell metacharacters in file paths
    const shellMetachars = /[;&|`$(){}[\]<>?*\\]/g;
    if (sanitized.includes('/') || sanitized.includes('\\')) {
      // This looks like a path, escape shell characters
      sanitized = sanitized.replace(shellMetachars, '\\$&');
    }

    return sanitized;
  }

  createSafeWrapper(originalFunction, operationType) {
    return async (...args) => {
      try {
        // Check if this is a destructive operation
        const target = args[0] || '';
        const isDestructive = this.isDestructiveOperation(operationType, target);

        if (isDestructive) {
          // Ask for confirmation
          const confirmed = await this.confirmAction(operationType, target);
          if (!confirmed) {
            return {
              success: false,
              error: 'Operation cancelled by user',
              cancelled: true
            };
          }
        }

        // Validate inputs
        for (let i = 0; i < args.length; i++) {
          if (typeof args[i] === 'string') {
            if (args[i].includes('/') || args[i].includes('\\')) {
              this.validatePath(args[i]);
            }
            args[i] = this.sanitizeInput(args[i]);
          }
        }

        // Execute the original function
        return await originalFunction.apply(this, args);
      } catch (error) {
        console.error(chalk.red(`❌ Safety check failed: ${error.message}`));
        return {
          success: false,
          error: error.message,
          safetyError: true
        };
      }
    };
  }

  enableSafetyMode() {
    this.confirmDestructive = true;
    console.log(chalk.green('✅ Safety mode enabled'));
  }

  disableSafetyMode() {
    this.confirmDestructive = false;
    console.log(chalk.yellow('⚠️  Safety mode disabled'));
  }

  getSafetyStatus() {
    return {
      confirmDestructive: this.confirmDestructive,
      dangerousOperations: this.dangerousOperations.length,
      enabled: true
    };
  }

  async createBackup(targetPath, operation) {
    try {
      if (!targetPath || typeof targetPath !== 'string') {
        return { success: false, error: 'Invalid target path for backup' };
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupName = `backup-${path.basename(targetPath)}-${timestamp}`;
      const backupPath = path.join(config.workspace.defaultPath, 'backups', backupName);

      // Create backups directory if it doesn't exist
      const backupsDir = path.dirname(backupPath);
      if (!fs.existsSync(backupsDir)) {
        fs.mkdirSync(backupsDir, { recursive: true });
      }

      // Copy the file/directory to backup location
      if (fs.existsSync(targetPath)) {
        const stats = fs.statSync(targetPath);
        
        if (stats.isDirectory()) {
          await this.copyDirectory(targetPath, backupPath);
        } else {
          fs.copyFileSync(targetPath, backupPath);
        }

        console.log(chalk.green(`💾 Backup created: ${backupPath}`));
        return { success: true, backupPath };
      } else {
        return { success: false, error: 'Target path does not exist' };
      }
    } catch (error) {
      console.error(chalk.red('❌ Backup creation failed:'), error.message);
      return { success: false, error: error.message };
    }
  }

  async copyDirectory(src, dest) {
    const entries = fs.readdirSync(src, { withFileTypes: true });
    
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }

    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);

      if (entry.isDirectory()) {
        await this.copyDirectory(srcPath, destPath);
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }
}

export default SafetyManager;
