#!/usr/bin/env node

import { spawn } from 'child_process';
import { createInterface } from 'readline';

const commands = [
  'hello',
  'status', 
  'create file demo.txt with This is a demo file',
  'list files',
  'read file demo.txt',
  'what is 2+2?',
  'voice status'
];

function runDemo() {
  console.log('🎬 Starting Jarvis-X Demo...\n');
  
  const jarvis = spawn('npm', ['start'], {
    cwd: process.cwd(),
    stdio: ['pipe', 'inherit', 'inherit']
  });

  let commandIndex = 0;

  function sendNextCommand() {
    if (commandIndex < commands.length) {
      const command = commands[commandIndex];
      console.log(`\n📝 Demo Command ${commandIndex + 1}: ${command}`);
      jarvis.stdin.write(command + '\n');
      commandIndex++;
      
      // Wait 3 seconds between commands
      setTimeout(sendNextCommand, 3000);
    } else {
      // End demo
      console.log('\n🏁 Demo complete - exiting...');
      jarvis.stdin.write('exit\n');
    }
  }

  // Wait for startup then start commands
  setTimeout(sendNextCommand, 2000);

  jarvis.on('close', (code) => {
    console.log(`\n✅ Demo finished with code ${code}`);
    process.exit(0);
  });
}

runDemo();
