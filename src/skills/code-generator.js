import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import GroqClient from '../core/groq-client.js';
import { config } from '../core/config.js';

const execPromise = promisify(exec);

class CodeGenerator {
  constructor(groqClient) {
    this.groq = groqClient || new GroqClient(config.groq.apiKey);
    this.projectsDir = path.join(config.workspace.defaultPath, 'projects');
    this.ensureProjectsDirectory();
  }

  ensureProjectsDirectory() {
    if (!fs.existsSync(this.projectsDir)) {
      fs.mkdirSync(this.projectsDir, { recursive: true });
      console.log(chalk.green(`✅ Created projects directory: ${this.projectsDir}`));
    }
  }

  async generateProject(description, projectName = null) {
    try {
      console.log(chalk.blue('🚀 Analyzing project requirements...'));

      // Generate project name if not provided
      if (!projectName) {
        projectName = await this.generateProjectName(description);
      }

      // Sanitize project name
      projectName = projectName.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
      const projectPath = path.join(this.projectsDir, projectName);

      // Check if project already exists
      if (fs.existsSync(projectPath)) {
        throw new Error(`Project "${projectName}" already exists at ${projectPath}`);
      }

      // Analyze the project type and requirements
      const projectAnalysis = await this.analyzeProjectRequirements(description);
      
      console.log(chalk.blue(`📋 Project Type: ${projectAnalysis.type}`));
      console.log(chalk.blue(`🛠️ Tech Stack: ${projectAnalysis.techStack.join(', ')}`));

      // Generate project structure and code
      const projectFiles = await this.generateProjectFiles(description, projectAnalysis);

      // Create project directory
      fs.mkdirSync(projectPath, { recursive: true });

      // Write all files
      for (const file of projectFiles) {
        const filePath = path.join(projectPath, file.path);
        const fileDir = path.dirname(filePath);
        
        // Create directory if it doesn't exist
        if (!fs.existsSync(fileDir)) {
          fs.mkdirSync(fileDir, { recursive: true });
        }

        fs.writeFileSync(filePath, file.content, 'utf-8');
        console.log(chalk.green(`✅ Created: ${file.path}`));
      }

      // Install dependencies if needed
      if (projectAnalysis.needsInstall) {
        await this.installDependencies(projectPath, projectAnalysis.packageManager);
      }

      console.log(chalk.green(`🎉 Project "${projectName}" created successfully at ${projectPath}`));
      
      return {
        success: true,
        projectName,
        projectPath,
        files: projectFiles,
        analysis: projectAnalysis
      };
    } catch (error) {
      console.error(chalk.red('❌ Code generation failed:'), error.message);
      return { success: false, error: error.message };
    }
  }

  async generateProjectName(description) {
    try {
      const response = await this.groq.chat(
        `Generate a short, descriptive project name (2-4 words, kebab-case) for: "${description}". 
        Only return the project name, nothing else.`,
        "You are a helpful assistant that generates concise, descriptive project names."
      );
      
      return response.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-');
    } catch (error) {
      return `project-${Date.now()}`;
    }
  }

  async analyzeProjectRequirements(description) {
    try {
      const prompt = `Analyze this project description and return a JSON object with project details:
"${description}"

Return JSON with:
{
  "type": "web-app|desktop-app|cli-tool|api|mobile-app|game|library",
  "techStack": ["technology1", "technology2"],
  "packageManager": "npm|yarn|pnpm|pip|gem|cargo",
  "needsInstall": true|false,
  "mainFiles": ["file1.ext", "file2.ext"],
  "hasDatabase": true|false,
  "hasAPI": true|false,
  "framework": "react|vue|angular|express|fastapi|django|none",
  "styling": "css|tailwind|bootstrap|scss|none",
  "complexity": "simple|medium|complex"
}

Only return the JSON object.`;

      const response = await this.groq.chat(prompt);
      return JSON.parse(response);
    } catch (error) {
      console.warn(chalk.yellow('⚠️ Analysis failed, using defaults'));
      return {
        type: 'web-app',
        techStack: ['html', 'css', 'javascript'],
        packageManager: 'npm',
        needsInstall: false,
        mainFiles: ['index.html', 'style.css', 'script.js'],
        hasDatabase: false,
        hasAPI: false,
        framework: 'none',
        styling: 'css',
        complexity: 'simple'
      };
    }
  }

  async generateProjectFiles(description, analysis) {
    try {
      console.log(chalk.blue('📝 Generating project files...'));

      const prompt = `Create a complete ${analysis.type} project based on this description:
"${description}"

Project specs:
- Type: ${analysis.type}
- Framework: ${analysis.framework}
- Styling: ${analysis.styling}
- Tech Stack: ${analysis.techStack.join(', ')}
- Complexity: ${analysis.complexity}

Generate ALL necessary files including:
${analysis.mainFiles.join(', ')}

For each file, provide:
1. File path (relative to project root)
2. Complete file content
3. Proper imports and exports
4. Comments for complex logic
5. Professional code quality

Return as JSON array:
[
  {
    "path": "relative/file/path.ext",
    "content": "complete file content here..."
  }
]

Make sure to include:
- package.json (if Node.js project)
- README.md with setup instructions
- Main application files
- Configuration files
- Basic styling
- Any necessary assets

Generate production-ready, complete code. Only return the JSON array.`;

      const response = await this.groq.chat(prompt);
      
      let files;
      try {
        files = JSON.parse(response);
      } catch (parseError) {
        // If JSON parsing fails, try to extract JSON from response
        const jsonMatch = response.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          files = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('Failed to parse generated files');
        }
      }

      // Validate and enhance files
      files = this.validateAndEnhanceFiles(files, analysis);
      
      return files;
    } catch (error) {
      console.error(chalk.red('❌ File generation failed:'), error.message);
      // Return basic project structure as fallback
      return this.generateFallbackProject(analysis);
    }
  }

  validateAndEnhanceFiles(files, analysis) {
    // Ensure we have essential files
    const hasPackageJson = files.some(f => f.path === 'package.json');
    const hasReadme = files.some(f => f.path === 'README.md');

    // Add package.json if missing and needed
    if (!hasPackageJson && analysis.packageManager === 'npm') {
      files.unshift({
        path: 'package.json',
        content: JSON.stringify({
          name: analysis.projectName || 'generated-project',
          version: '1.0.0',
          description: 'Generated by Jarvis-X',
          main: 'index.js',
          scripts: {
            start: 'node index.js',
            dev: 'node --watch index.js',
            build: 'echo "Build step placeholder"'
          },
          keywords: ['jarvis-x', 'generated'],
          author: 'Jarvis-X AI Assistant',
          license: 'MIT'
        }, null, 2)
      });
    }

    // Add README.md if missing
    if (!hasReadme) {
      files.push({
        path: 'README.md',
        content: `# Generated Project

This project was generated by Jarvis-X AI Assistant.

## Project Details
- Type: ${analysis.type}
- Framework: ${analysis.framework}
- Tech Stack: ${analysis.techStack.join(', ')}

## Setup
\`\`\`bash
# Install dependencies (if applicable)
${analysis.packageManager} install

# Run the project
${analysis.packageManager} start
\`\`\`

## Files
${files.map(f => `- \`${f.path}\``).join('\n')}

Generated on: ${new Date().toISOString()}
`
      });
    }

    return files;
  }

  generateFallbackProject(analysis) {
    return [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Generated Project</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="container">
        <h1>Welcome to Your Generated Project</h1>
        <p>This is a basic ${analysis.type} generated by Jarvis-X.</p>
        <button onclick="showMessage()">Click Me!</button>
    </div>
    <script src="script.js"></script>
</body>
</html>`
      },
      {
        path: 'style.css',
        content: `* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    line-height: 1.6;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
}

.container {
    background: white;
    padding: 2rem;
    border-radius: 10px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
    text-align: center;
    max-width: 600px;
}

h1 {
    color: #333;
    margin-bottom: 1rem;
}

p {
    color: #666;
    margin-bottom: 1.5rem;
}

button {
    background: #667eea;
    color: white;
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: 5px;
    cursor: pointer;
    font-size: 1rem;
    transition: background 0.3s ease;
}

button:hover {
    background: #5a67d8;
}`
      },
      {
        path: 'script.js',
        content: `function showMessage() {
    alert('Hello from your Jarvis-X generated project!');
    console.log('Project generated successfully by Jarvis-X');
}

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    console.log('Generated ${analysis.type} loaded successfully');
    console.log('Framework: ${analysis.framework}');
    console.log('Tech Stack: ${analysis.techStack.join(', ')}');
});`
      }
    ];
  }

  async installDependencies(projectPath, packageManager = 'npm') {
    try {
      console.log(chalk.blue(`📦 Installing dependencies with ${packageManager}...`));
      
      const commands = {
        npm: 'npm install',
        yarn: 'yarn install',
        pnpm: 'pnpm install',
        pip: 'pip install -r requirements.txt',
        gem: 'bundle install',
        cargo: 'cargo build'
      };

      const command = commands[packageManager] || commands.npm;
      
      const { stdout, stderr } = await execPromise(command, { cwd: projectPath });
      
      if (stderr && !stderr.includes('WARN')) {
        console.warn(chalk.yellow('⚠️ Installation warnings:'), stderr);
      }
      
      console.log(chalk.green('✅ Dependencies installed successfully'));
      return { success: true, output: stdout };
    } catch (error) {
      console.error(chalk.red('❌ Dependency installation failed:'), error.message);
      return { success: false, error: error.message };
    }
  }

  async runProject(projectPath, command = null) {
    try {
      if (!fs.existsSync(projectPath)) {
        throw new Error(`Project not found: ${projectPath}`);
      }

      // Auto-detect run command if not provided
      if (!command) {
        command = await this.detectRunCommand(projectPath);
      }

      console.log(chalk.blue(`🏃 Running project with: ${command}`));
      
      const childProcess = exec(command, { cwd: projectPath });
      
      childProcess.stdout.on('data', (data) => {
        console.log(chalk.green('📤'), data);
      });

      childProcess.stderr.on('data', (data) => {
        console.log(chalk.yellow('⚠️'), data);
      });

      console.log(chalk.blue(`🚀 Project started. PID: ${childProcess.pid}`));
      
      return {
        success: true,
        pid: childProcess.pid,
        command,
        process: childProcess
      };
    } catch (error) {
      console.error(chalk.red('❌ Failed to run project:'), error.message);
      return { success: false, error: error.message };
    }
  }

  async detectRunCommand(projectPath) {
    const packageJsonPath = path.join(projectPath, 'package.json');
    
    if (fs.existsSync(packageJsonPath)) {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
      
      if (packageJson.scripts?.start) {
        return 'npm start';
      } else if (packageJson.scripts?.dev) {
        return 'npm run dev';
      } else if (packageJson.main) {
        return `node ${packageJson.main}`;
      }
    }
    
    // Check for common files
    if (fs.existsSync(path.join(projectPath, 'index.html'))) {
      return 'python3 -m http.server 8000'; // Simple HTTP server
    }
    
    if (fs.existsSync(path.join(projectPath, 'main.py'))) {
      return 'python3 main.py';
    }
    
    return 'echo "No run command detected. Please specify manually."';
  }

  async listProjects() {
    try {
      if (!fs.existsSync(this.projectsDir)) {
        return { success: true, projects: [] };
      }

      const items = fs.readdirSync(this.projectsDir, { withFileTypes: true });
      const projects = items
        .filter(item => item.isDirectory())
        .map(dir => {
          const projectPath = path.join(this.projectsDir, dir.name);
          const stats = fs.statSync(projectPath);
          
          return {
            name: dir.name,
            path: projectPath,
            created: stats.birthtime,
            modified: stats.mtime,
            hasPackageJson: fs.existsSync(path.join(projectPath, 'package.json')),
            hasReadme: fs.existsSync(path.join(projectPath, 'README.md'))
          };
        });

      return { success: true, projects };
    } catch (error) {
      console.error(chalk.red('❌ Failed to list projects:'), error.message);
      return { success: false, error: error.message };
    }
  }
}

export default CodeGenerator;
