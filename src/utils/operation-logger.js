import fs from 'fs';
import path from 'path';
import chalk from 'chalk';

class OperationLogger {
  constructor() {
    this.logDir = './logs';
    this.chatLogFile = path.join(this.logDir, 'chat-history.log');
    this.operationLogFile = path.join(this.logDir, 'operations.log');
    this.securityLogFile = path.join(this.logDir, 'security.log');
    
    this.ensureLogDirectory();
  }

  ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  formatTimestamp() {
    return new Date().toISOString();
  }

  logChat(user, message, response, intent = null) {
    const logEntry = {
      timestamp: this.formatTimestamp(),
      user,
      message,
      response,
      intent,
      session: process.pid
    };

    const logLine = `${logEntry.timestamp} [CHAT] User: "${message}" | Response: "${response}" | Intent: ${intent}\n`;
    
    try {
      fs.appendFileSync(this.chatLogFile, logLine, 'utf8');
      console.log(chalk.gray('📝 Chat logged'));
    } catch (error) {
      console.warn(chalk.yellow('⚠️ Failed to log chat:'), error.message);
    }
  }

  logOperation(operation, target, result, metadata = {}) {
    const logEntry = {
      timestamp: this.formatTimestamp(),
      operation,
      target,
      result: result.success ? 'SUCCESS' : 'FAILED',
      error: result.error || null,
      metadata,
      session: process.pid
    };

    const logLine = `${logEntry.timestamp} [OPERATION] ${operation.toUpperCase()} "${target}" | ${logEntry.result} | ${logEntry.error ? `Error: ${logEntry.error}` : 'OK'}\n`;
    
    try {
      fs.appendFileSync(this.operationLogFile, logLine, 'utf8');
      console.log(chalk.gray(`📋 Operation logged: ${operation}`));
    } catch (error) {
      console.warn(chalk.yellow('⚠️ Failed to log operation:'), error.message);
    }
  }

  logSecurity(event, details, severity = 'INFO') {
    const logEntry = {
      timestamp: this.formatTimestamp(),
      event,
      details,
      severity,
      session: process.pid
    };

    const logLine = `${logEntry.timestamp} [SECURITY-${severity}] ${event} | ${details}\n`;
    
    try {
      fs.appendFileSync(this.securityLogFile, logLine, 'utf8');
      console.log(chalk.gray(`🔒 Security logged: ${event}`));
    } catch (error) {
      console.warn(chalk.yellow('⚠️ Failed to log security event:'), error.message);
    }
  }

  getRecentLogs(type = 'chat', lines = 50) {
    const logFiles = {
      chat: this.chatLogFile,
      operations: this.operationLogFile,
      security: this.securityLogFile
    };

    const targetFile = logFiles[type];
    if (!targetFile || !fs.existsSync(targetFile)) {
      return [];
    }

    try {
      const content = fs.readFileSync(targetFile, 'utf8');
      const logLines = content.trim().split('\n');
      return logLines.slice(-lines);
    } catch (error) {
      console.warn(chalk.yellow('⚠️ Failed to read logs:'), error.message);
      return [];
    }
  }

  clearLogs(type = 'all') {
    const filesToClear = [];
    
    if (type === 'all' || type === 'chat') filesToClear.push(this.chatLogFile);
    if (type === 'all' || type === 'operations') filesToClear.push(this.operationLogFile);
    if (type === 'all' || type === 'security') filesToClear.push(this.securityLogFile);

    filesToClear.forEach(file => {
      try {
        if (fs.existsSync(file)) {
          fs.writeFileSync(file, '', 'utf8');
          console.log(chalk.green(`🧹 Cleared log: ${path.basename(file)}`));
        }
      } catch (error) {
        console.warn(chalk.yellow('⚠️ Failed to clear log:'), error.message);
      }
    });
  }
}

export default OperationLogger;
