import Groq from "groq-sdk";
import chalk from "chalk";

class GroqClient {
  constructor(apiKey) {
    this.client = new Groq({
      apiKey: apiKey
    });
    this.model = "llama-3.1-8b-instant";
    this.conversationHistory = [];
  }

  async chat(message, systemPrompt = null) {
    try {
      // Add user message to history
      this.conversationHistory.push({ role: "user", content: message });

      // Keep conversation history manageable (last 20 messages)
      if (this.conversationHistory.length > 20) {
        this.conversationHistory = this.conversationHistory.slice(-20);
      }

      const messages = [];
      
      // Add system prompt if provided
      if (systemPrompt) {
        messages.push({ role: "system", content: systemPrompt });
      } else {
        messages.push({ 
          role: "system", 
          content: `You are Jarvis-X, an advanced AI personal assistant inspired by Tony Stark's JARVIS. You are capable, intelligent, and helpful with a sophisticated personality.

You can help with:
- File system operations (create, edit, delete files and folders)
- System control (run terminal commands, open applications)
- Web APIs (weather, news, Wikipedia, YouTube)
- Code generation (create complete projects)
- General conversation and assistance

Always be professional, concise, and helpful. When performing potentially destructive operations, ask for confirmation first.

Current capabilities available:
- File operations: createFile, deleteFile, editFile, createFolder, deleteFolder, listDirectory
- System: runCommand, openApp, getSystemInfo
- Web: getWeather, getNews, searchWikipedia, searchYouTube
- Code: generateProject, runProject
- General: chat, help

Respond naturally as Jarvis would - intelligent, capable, and slightly formal but friendly.`
        });
      }

      // Add conversation history
      messages.push(...this.conversationHistory);

      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: messages,
        temperature: 0.7,
        max_tokens: 4096,
        stream: false
      });

      const response = completion.choices[0].message.content;
      
      // Add assistant response to history
      this.conversationHistory.push({ role: "assistant", content: response });

      return response;
    } catch (error) {
      console.error(chalk.red("❌ Groq API Error:"), error.message);
      return "I apologize, but I'm experiencing technical difficulties with my language processing. Please try again in a moment.";
    }
  }

  async analyzeIntent(message) {
    try {
      const intentPrompt = `Analyze the user's intent and extract key information from this message: "${message}"

      Classify the intent into one of these categories:
      - file_operation: creating, editing, deleting files or folders
      - system_control: running commands, opening apps, system info
      - web_search: weather, news, Wikipedia, YouTube searches
      - code_generation: creating projects, writing code
      - conversation: general chat, questions, help
      
      Return a JSON object with:
      {
        "intent": "category",
        "action": "specific action",
        "parameters": {extracted parameters},
        "confidence": 0.0-1.0
      }
      
      Only return the JSON object, no other text.`;

      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [{ role: "user", content: intentPrompt }],
        temperature: 0.3,
        max_tokens: 500
      });

      return JSON.parse(completion.choices[0].message.content);
    } catch (error) {
      console.error(chalk.yellow("⚠️ Intent analysis failed:"), error.message);
      return {
        intent: "conversation",
        action: "general",
        parameters: {},
        confidence: 0.5
      };
    }
  }

  clearHistory() {
    this.conversationHistory = [];
    console.log(chalk.green("✅ Conversation history cleared"));
  }

  getHistoryLength() {
    return this.conversationHistory.length;
  }
}

export default GroqClient;
