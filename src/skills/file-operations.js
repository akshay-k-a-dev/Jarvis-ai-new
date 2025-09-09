import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import { config } from '../core/config.js';
import OperationLogger from '../utils/operation-logger.js';

class FileOperations {
  constructor() {
    this.workspacePath = config.workspace.defaultPath;
    this.logger = new OperationLogger();
    this.sensitiveSystemPaths = [
      '/', '/bin', '/sbin', '/usr', '/usr/bin', '/usr/sbin', '/usr/local/bin',
      '/etc', '/var', '/root', '/home', '/boot', '/dev', '/proc', '/sys',
      '/lib', '/lib64', '/opt', '/mnt', '/media', '/run', '/tmp/systemd',
      'C:\\Windows', 'C:\\Program Files', 'C:\\Program Files (x86)',
      'C:\\Users\\All Users', 'C:\\ProgramData', 'C:\\System Volume Information'
    ];
    this.ensureWorkspaceExists();
  }

  ensureWorkspaceExists() {
    if (!fs.existsSync(this.workspacePath)) {
      fs.mkdirSync(this.workspacePath, { recursive: true });
      console.log(chalk.green(`✅ Created workspace directory: ${this.workspacePath}`));
    }
  }

  resolvePath(inputPath) {
    // If path is absolute, use it as is
    if (path.isAbsolute(inputPath)) {
      return inputPath;
    }
    // If path starts with ./, resolve relative to current directory
    if (inputPath.startsWith('./')) {
      return path.resolve(process.cwd(), inputPath);
    }
    // Otherwise, resolve relative to workspace
    return path.resolve(this.workspacePath, inputPath);
  }

  validatePath(filePath) {
    const resolvedPath = this.resolvePath(filePath);
    
    // Enhanced security: Check against sensitive system paths
    const isSensitivePath = this.sensitiveSystemPaths.some(sensitivePath => {
      const normalizedPath = resolvedPath.toLowerCase();
      const normalizedSensitive = sensitivePath.toLowerCase();
      return normalizedPath === normalizedSensitive || 
             normalizedPath.startsWith(normalizedSensitive + path.sep) ||
             (normalizedSensitive === '/' && normalizedPath.startsWith('/') && normalizedPath.split('/').length <= 3);
    });
    
    if (isSensitivePath) {
      this.logger.logSecurity('BLOCKED_SYSTEM_PATH', `Attempted access to sensitive path: ${resolvedPath}`, 'CRITICAL');
      throw new Error(`🚫 SECURITY: Access denied to system path: ${resolvedPath}`);
    }
    
    // Check if path is within allowed directories
    const isInWorkspace = resolvedPath.startsWith(this.workspacePath);
    const isInCurrentDir = resolvedPath.startsWith(process.cwd());
    const isInHomeDesktop = resolvedPath.includes('/Desktop/') || resolvedPath.includes('\\Desktop\\');
    
    if (!isInWorkspace && !isInCurrentDir && !isInHomeDesktop) {
      this.logger.logSecurity('BLOCKED_PATH_ACCESS', `Access denied to: ${resolvedPath}`, 'HIGH');
      throw new Error(`Access denied: Path must be within workspace (${this.workspacePath}), current directory, or Desktop`);
    }
    
    // Additional validation: Check for path traversal attempts
    if (resolvedPath.includes('..') || resolvedPath.includes('~')) {
      this.logger.logSecurity('PATH_TRAVERSAL_ATTEMPT', `Path traversal detected: ${filePath}`, 'HIGH');
      throw new Error(`🚫 SECURITY: Path traversal not allowed: ${filePath}`);
    }
    
    return resolvedPath;
  }

  validateExtension(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (config.workspace.allowedExtensions.length > 0 && 
        !config.workspace.allowedExtensions.includes(ext)) {
      throw new Error(`File extension '${ext}' is not allowed. Allowed extensions: ${config.workspace.allowedExtensions.join(', ')}`);
    }
  }

  async createFile(filePath, content = '') {
    const startTime = Date.now();
    try {
      const resolvedPath = this.validatePath(filePath);
      this.validateExtension(resolvedPath);
      
      // Check if file already exists
      if (fs.existsSync(resolvedPath)) {
        this.logger.logSecurity('FILE_OVERWRITE_ATTEMPT', `Attempted to overwrite existing file: ${resolvedPath}`, 'MEDIUM');
        throw new Error(`File already exists: ${resolvedPath}. Use editFile to modify existing files.`);
      }
      
      // Create directory if it doesn't exist
      const dir = path.dirname(resolvedPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        this.logger.logOperation('CREATE_DIRECTORY', dir, { success: true }, { auto_created: true });
      }
      
      // Check content size
      if (Buffer.byteLength(content, 'utf8') > config.workspace.maxFileSize) {
        throw new Error(`File too large. Maximum size: ${config.workspace.maxFileSize} bytes`);
      }
      
      // Create backup if overwriting (safety measure)
      const backupCreated = await this.createBackupIfNeeded(resolvedPath);
      
      fs.writeFileSync(resolvedPath, content, 'utf-8');
      console.log(chalk.green(`✅ File created: ${resolvedPath}`));
      
      const result = { success: true, path: resolvedPath, backup: backupCreated };
      this.logger.logOperation('CREATE_FILE', resolvedPath, result, { 
        size: Buffer.byteLength(content, 'utf8'),
        duration: Date.now() - startTime
      });
      
      return result;
    } catch (error) {
      console.error(chalk.red(`❌ Failed to create file: ${error.message}`));
      const result = { success: false, error: error.message };
      this.logger.logOperation('CREATE_FILE', filePath, result, { 
        duration: Date.now() - startTime 
      });
      return result;
    }
  }

  async createBackupIfNeeded(filePath) {
    if (fs.existsSync(filePath)) {
      try {
        const backupPath = `${filePath}.backup.${Date.now()}`;
        fs.copyFileSync(filePath, backupPath);
        console.log(chalk.blue(`💾 Backup created: ${backupPath}`));
        return backupPath;
      } catch (error) {
        console.warn(chalk.yellow('⚠️ Failed to create backup:'), error.message);
      }
    }
    return null;
  }

  async readFile(filePath) {
    try {
      const resolvedPath = this.validatePath(filePath);
      
      if (!fs.existsSync(resolvedPath)) {
        throw new Error(`File not found: ${resolvedPath}`);
      }
      
      const stats = fs.statSync(resolvedPath);
      if (stats.size > config.workspace.maxFileSize) {
        throw new Error(`File too large to read. Maximum size: ${config.workspace.maxFileSize} bytes`);
      }
      
      const content = fs.readFileSync(resolvedPath, 'utf-8');
      console.log(chalk.blue(`📖 Read file: ${resolvedPath}`));
      return { success: true, content, path: resolvedPath };
    } catch (error) {
      console.error(chalk.red(`❌ Failed to read file: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async editFile(filePath, newContent) {
    try {
      const resolvedPath = this.validatePath(filePath);
      
      if (!fs.existsSync(resolvedPath)) {
        throw new Error(`File not found: ${resolvedPath}`);
      }
      
      // Check content size
      if (Buffer.byteLength(newContent, 'utf8') > config.workspace.maxFileSize) {
        throw new Error(`File too large. Maximum size: ${config.workspace.maxFileSize} bytes`);
      }
      
      fs.writeFileSync(resolvedPath, newContent, 'utf-8');
      console.log(chalk.yellow(`✏️ File edited: ${resolvedPath}`));
      return { success: true, path: resolvedPath };
    } catch (error) {
      console.error(chalk.red(`❌ Failed to edit file: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async deleteFile(filePath) {
    try {
      const resolvedPath = this.validatePath(filePath);
      
      if (!fs.existsSync(resolvedPath)) {
        throw new Error(`File not found: ${resolvedPath}`);
      }
      
      if (fs.statSync(resolvedPath).isDirectory()) {
        throw new Error(`Cannot delete directory with deleteFile. Use deleteFolder instead.`);
      }
      
      fs.unlinkSync(resolvedPath);
      console.log(chalk.red(`🗑️ File deleted: ${resolvedPath}`));
      return { success: true, path: resolvedPath };
    } catch (error) {
      console.error(chalk.red(`❌ Failed to delete file: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async createFolder(folderPath) {
    try {
      const resolvedPath = this.validatePath(folderPath);
      
      if (fs.existsSync(resolvedPath)) {
        return { success: true, path: resolvedPath, message: 'Folder already exists' };
      }
      
      fs.mkdirSync(resolvedPath, { recursive: true });
      console.log(chalk.green(`📂 Folder created: ${resolvedPath}`));
      return { success: true, path: resolvedPath };
    } catch (error) {
      console.error(chalk.red(`❌ Failed to create folder: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async deleteFolder(folderPath, recursive = false) {
    try {
      const resolvedPath = this.validatePath(folderPath);
      
      if (!fs.existsSync(resolvedPath)) {
        throw new Error(`Folder not found: ${resolvedPath}`);
      }
      
      if (!fs.statSync(resolvedPath).isDirectory()) {
        throw new Error(`Path is not a directory: ${resolvedPath}`);
      }
      
      // Check if folder is empty or if recursive deletion is allowed
      const files = fs.readdirSync(resolvedPath);
      if (files.length > 0 && !recursive) {
        throw new Error(`Folder is not empty. Use recursive=true to delete non-empty folders.`);
      }
      
      fs.rmSync(resolvedPath, { recursive: true, force: true });
      console.log(chalk.red(`🗑️ Folder deleted: ${resolvedPath}`));
      return { success: true, path: resolvedPath };
    } catch (error) {
      console.error(chalk.red(`❌ Failed to delete folder: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async listDirectory(dirPath = '.') {
    try {
      const resolvedPath = this.validatePath(dirPath);
      
      if (!fs.existsSync(resolvedPath)) {
        throw new Error(`Directory not found: ${resolvedPath}`);
      }
      
      if (!fs.statSync(resolvedPath).isDirectory()) {
        throw new Error(`Path is not a directory: ${resolvedPath}`);
      }
      
      const items = fs.readdirSync(resolvedPath, { withFileTypes: true });
      const result = items.map(item => ({
        name: item.name,
        type: item.isDirectory() ? 'directory' : 'file',
        path: path.join(resolvedPath, item.name)
      }));
      
      console.log(chalk.blue(`📁 Listed directory: ${resolvedPath}`));
      return { success: true, items: result, path: resolvedPath };
    } catch (error) {
      console.error(chalk.red(`❌ Failed to list directory: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async getFileInfo(filePath) {
    try {
      const resolvedPath = this.validatePath(filePath);
      
      if (!fs.existsSync(resolvedPath)) {
        throw new Error(`Path not found: ${resolvedPath}`);
      }
      
      const stats = fs.statSync(resolvedPath);
      const info = {
        path: resolvedPath,
        type: stats.isDirectory() ? 'directory' : 'file',
        size: stats.size,
        created: stats.birthtime,
        modified: stats.mtime,
        accessed: stats.atime,
        permissions: stats.mode.toString(8)
      };
      
      console.log(chalk.blue(`ℹ️ File info: ${resolvedPath}`));
      return { success: true, info };
    } catch (error) {
      console.error(chalk.red(`❌ Failed to get file info: ${error.message}`));
      return { success: false, error: error.message };
    }
  }
}

export default FileOperations;
