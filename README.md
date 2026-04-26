# Chatter - AI Story Generation with Multi-Agent Architecture

A web application with two communicating AI agents that generate and enhance creative story continuations using an LLM.

## Architecture

This project uses a **two-agent architecture**:

- **Agent A (User-facing API)** - Port 3001
  - Serves the web UI
  - Receives user story prompts
  - Generates initial story options using the LLM
  - Communicates with Agent B for enhancement

- **Agent B (Enhancement Service)** - Port 3002
  - Enhances and refines story options from Agent A
  - Makes suggestions more engaging and creative
  - Operates independently as a separate service

## Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Install concurrently (optional, for running both agents):**
   ```bash
   npm install -D concurrently
   ```

3. **Run both agents together:**
   ```bash
   npm run dev
   ```
   This starts Agent A on `http://localhost:3001` and Agent B on `http://localhost:3002`

4. **Or run them separately:**
   ```bash
   npm run start:agent-a  # Terminal 1
   npm run start:agent-b  # Terminal 2
   ```

5. **Open in browser:**
   Navigate to `http://localhost:3001`

## How it works

1. **User Input**: User enters an initial story sentence
2. **Automatic Generation**: The system automatically generates 5 continuation sentences using a collaborative multi-agent process:
   - **Agent A** calls the LLM to generate 3-5 possible next sentences
   - **Agent B** enhances and refines these options to be more engaging and creative
   - **Agent B** validates each enhanced option, asking critical questions:
     * Does it maintain narrative consistency?
     * Does it keep a consistent tone?
     * Does it advance the plot meaningfully?
     * Is it natural and engaging?
   - **Agent A** receives Agent B's validation feedback and uses it to make an informed selection
   - Agent A selects the sentence that best aligns with Agent B's validation criteria
   - The selected sentence is automatically added to the story
3. **Iteration**: This collaborative process repeats 5 times, building the story automatically
4. **Result**: The user receives a complete, AI-generated story built through intelligent multi-agent collaboration

The beauty of this approach is that the agents ask each other critical questions about narrative flow, tone, and consistency, ensuring each selected sentence creates a coherent and well-written story.

## Railway Deployment

### Using railway.json

This project includes a `railway.json` file that defines both services. To deploy:

1. Connect your GitHub repository to Railway
2. Railway will automatically detect both services from `railway.json`
3. Set the required environment variables for both services:
   - `LLM_PROVIDER`
   - `LLM_API_KEY`
   - `LLM_ENDPOINT`
   - `LLM_MODEL`

### Agent B Discovery

Agent A automatically discovers Agent B's URL:
- **Local development**: `http://localhost:3002` (default)
- **Railway production**: Set `AGENT_B_URL` environment variable to Agent B's public Railway domain

## Environment Variables

Create a `.env` file with:

```bash
LLM_PROVIDER=anthropic
LLM_API_KEY=your_api_key
LLM_ENDPOINT=your_endpoint_url
LLM_MODEL=claude-haiku-4-5
AGENT_B_URL=http://localhost:3002  # or Railway domain in production
```

## API Configuration

Both agents use the same LLM configuration. You can update the API key and endpoint in your `.env` file:

```javascript
const LLM_CONFIG = {
    provider: 'anthropic',
    apiKey: 'YOUR_API_KEY_HERE',
    endpoint: 'YOUR_API_ENDPOINT',
    model: 'claude-haiku-4-5'
};
```

## API Endpoints

### Agent A (Port 3001)

#### `POST /api/continue-story`
Generates story options for manual selection.
```json
{
  "story": "Once upon a time there was a lonely castle"
}
```
Returns: `{ "options": ["sentence1", "sentence2", "sentence3"] }`

#### `POST /api/auto-continue`
Generates a single continuation sentence and automatically selects it using LLM evaluation.
```json
{
  "story": "Once upon a time there was a lonely castle"
}
```
Returns: `{ "selectedSentence": "...", "newStory": "..." }`

#### `GET /health`
Health check endpoint for Agent A.

### Agent B (Port 3002)

#### `POST /api/enhance-options`
Enhances story options to be more engaging and creative.
```json
{
  "stoPOST /api/validate-options`
Validates and critiques each option, providing detailed feedback on narrative consistency, tone, plot advancement, and engagement.
```json
{
  "story": "Once upon a time there was a lonely castle",
  "options": ["sentence1", "sentence2"],
  "enhancedOptions": ["enhanced_sentence1", "enhanced_sentence2"]
}
```
Returns: `{ "validationFeedback": {...}, "rawFeedback": "..." }`

#### `ry": "Once upon a time there was a lonely castle",
  "options": ["sentence1", "sentence2"]
}
```
Returns: `{ "options": ["enhanced_sentence1", "enhanced_sentence2"] }`

#### `GET /health`
Health check endpoint for Agent B.

## Features

- Automatic multi-turn story generation with AI agents
- Intelligent sentence selection for narrative continuity
- Two-agent architecture for specialized tasks (generation and enhancement)
- Clean, responsive Bootstrap UI
- Server-side API handling for CORS compliance
- Extensible design for adding more specialized agents
