import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import FileOperations from '../skills/file-operations.js';
import OperationLogger from '../utils/operation-logger.js';

class FileSystemAgent {
  constructor() {
    this.fileOps = new FileOperations();
    this.logger = new OperationLogger();
    this.name = 'FileSystem Interaction Enhancer Agent';
    this.version = '1.0.0';
  }

  /**
   * Step 1: Generate JSON plan for file system operation
   */
  async planOperation(userRequest) {
    const startTime = Date.now();
    
    try {
      console.log(chalk.blue('🧠 Analyzing request:'), userRequest);
      
      const plan = await this.analyzeRequest(userRequest);
      
      this.logger.logOperation('PLAN_GENERATION', userRequest, { success: true }, { 
        plan, 
        duration: Date.now() - startTime 
      });
      
      console.log(chalk.cyan('📋 Generated plan:'), JSON.stringify(plan, null, 2));
      return { success: true, plan };
      
    } catch (error) {
      console.error(chalk.red('❌ Planning failed:'), error.message);
      
      const result = { success: false, error: error.message };
      this.logger.logOperation('PLAN_GENERATION', userRequest, result, { 
        duration: Date.now() - startTime 
      });
      
      return result;
    }
  }

  /**
   * Analyze user request and generate structured plan
   */
  async analyzeRequest(request) {
    const normalizedRequest = request.toLowerCase().trim();
    
    // Delete operations
    if (normalizedRequest.includes('delete') || normalizedRequest.includes('remove')) {
      const target = this.extractTarget(request, ['delete', 'remove']);
      return {
        action: 'delete',
        target: target,
        type: await this.determineTargetType(target),
        safety_checks: ['validate_path', 'check_system_paths', 'backup_if_important'],
        confirmation_required: true,
        files_to_update: 0,
        estimated_time: '< 1 second'
      };
    }
    
    // Create operations
    if (normalizedRequest.includes('create') || normalizedRequest.includes('make')) {
      const target = this.extractTarget(request, ['create', 'make']);
      const content = this.extractContent(request);
      
      return {
        action: 'create',
        target: target,
        type: target.includes('.') ? 'file' : 'directory',
        content: content,
        safety_checks: ['validate_path', 'check_existing', 'validate_extension'],
        confirmation_required: false,
        files_to_update: 1,
        estimated_time: '< 1 second'
      };
    }
    
    // Read operations
    if (normalizedRequest.includes('read') || normalizedRequest.includes('show') || normalizedRequest.includes('cat')) {
      const target = this.extractTarget(request, ['read', 'show', 'cat']);
      return {
        action: 'read',
        target: target,
        type: 'file',
        safety_checks: ['validate_path', 'check_permissions'],
        confirmation_required: false,
        files_to_update: 0,
        estimated_time: '< 1 second'
      };
    }
    
    // List operations
    if (normalizedRequest.includes('list') || normalizedRequest.includes('ls') || normalizedRequest.includes('dir')) {
      const target = this.extractTarget(request, ['list', 'ls', 'dir']) || '.';
      return {
        action: 'list',
        target: target,
        type: 'directory',
        safety_checks: ['validate_path'],
        confirmation_required: false,
        files_to_update: 0,
        estimated_time: '< 1 second'
      };
    }
    
    // Default fallback
    throw new Error('Could not determine file system operation from request');
  }

  /**
   * Extract target path from user request
   */
  extractTarget(request, actionWords) {
    for (const word of actionWords) {
      const regex = new RegExp(`${word}\\s+(.+?)(?:\\s+(with|containing|content)\\s+|$)`, 'i');
      const match = request.match(regex);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
    
    // Fallback: take the last word that looks like a path
    const words = request.split(/\s+/);
    for (let i = words.length - 1; i >= 0; i--) {
      const word = words[i];
      if (word.includes('/') || word.includes('\\') || word.includes('.') || word.length > 3) {
        return word;
      }
    }
    
    throw new Error('Could not extract target path from request');
  }

  /**
   * Extract content for create operations
   */
  extractContent(request) {
    const contentMatches = [
      /with\s+(?:content\s+)?['"](.*?)['"]$/i,
      /with\s+(?:content\s+)?(.+)$/i,
      /containing\s+['"](.*?)['"]$/i,
      /containing\s+(.+)$/i
    ];
    
    for (const regex of contentMatches) {
      const match = request.match(regex);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
    
    return ''; // Default empty content
  }

  /**
   * Determine if target is file or directory
   */
  async determineTargetType(target) {
    try {
      const resolvedPath = this.fileOps.resolvePath(target);
      if (fs.existsSync(resolvedPath)) {
        const stats = fs.statSync(resolvedPath);
        return stats.isDirectory() ? 'directory' : 'file';
      }
    } catch (error) {
      // Path doesn't exist or can't be resolved
    }
    
    // Guess based on extension
    return target.includes('.') ? 'file' : 'directory';
  }

  /**
   * Step 2: Execute the planned operation safely
   */
  async executeOperation(plan) {
    const startTime = Date.now();
    
    try {
      console.log(chalk.green('⚡ Executing operation:'), plan.action);
      
      let result;
      
      switch (plan.action) {
        case 'create':
          if (plan.type === 'file') {
            result = await this.fileOps.createFile(plan.target, plan.content || '');
          } else {
            result = await this.fileOps.createFolder(plan.target);
          }
          break;
          
        case 'delete':
          if (plan.confirmation_required) {
            console.log(chalk.yellow('⚠️ DESTRUCTIVE OPERATION - Confirmation required'));
            // In a real implementation, you'd wait for user confirmation
            console.log(chalk.gray('Auto-confirming for demo (implement confirmation prompt)'));
          }
          
          if (plan.type === 'file') {
            result = await this.fileOps.deleteFile(plan.target);
          } else {
            result = await this.fileOps.deleteFolder(plan.target, true);
          }
          break;
          
        case 'read':
          result = await this.fileOps.readFile(plan.target);
          break;
          
        case 'list':
          result = await this.fileOps.listDirectory(plan.target);
          break;
          
        default:
          throw new Error(`Unknown operation: ${plan.action}`);
      }
      
      this.logger.logOperation('EXECUTE_OPERATION', plan.target, result, { 
        action: plan.action,
        plan,
        duration: Date.now() - startTime
      });
      
      return result;
      
    } catch (error) {
      console.error(chalk.red('❌ Execution failed:'), error.message);
      
      const result = { success: false, error: error.message };
      this.logger.logOperation('EXECUTE_OPERATION', plan.target, result, { 
        action: plan.action,
        duration: Date.now() - startTime 
      });
      
      return result;
    }
  }

  /**
   * Main workflow: Plan → Execute
   */
  async processRequest(userRequest) {
    console.log(chalk.magenta('🤖 FileSystem Agent Processing:'), userRequest);
    
    // Log the chat interaction
    this.logger.logChat('user', userRequest, '', 'filesystem_operation');
    
    // Step 1: Generate JSON plan
    const planResult = await this.planOperation(userRequest);
    if (!planResult.success) {
      return planResult;
    }
    
    // Step 2: Execute operation
    const executeResult = await this.executeOperation(planResult.plan);
    
    // Log the response
    const responseText = executeResult.success 
      ? `Operation completed: ${planResult.plan.action} ${planResult.plan.target}`
      : `Operation failed: ${executeResult.error}`;
      
    this.logger.logChat('system', userRequest, responseText, 'filesystem_operation');
    
    return {
      success: executeResult.success,
      plan: planResult.plan,
      result: executeResult,
      response: responseText
    };
  }

  /**
   * Get operation logs for debugging
   */
  getRecentLogs(type = 'operations', lines = 20) {
    return this.logger.getRecentLogs(type, lines);
  }

  /**
   * Clear logs
   */
  clearLogs(type = 'all') {
    this.logger.clearLogs(type);
  }

  /**
   * Get agent status
   */
  getStatus() {
    return {
      name: this.name,
      version: this.version,
      workspace: this.fileOps.workspacePath,
      logging_enabled: true,
      safety_checks: [
        'system_path_blocking',
        'path_traversal_protection', 
        'extension_validation',
        'backup_creation',
        'operation_logging'
      ]
    };
  }
}

export default FileSystemAgent;
