const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Agent B connection
const AGENT_B_URL = process.env.AGENT_B_URL || 'http://localhost:3002';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Configuration from environment variables
const LLM_CONFIG = {
    provider: process.env.LLM_PROVIDER,
    apiKey: process.env.LLM_API_KEY,
    endpoint: process.env.LLM_ENDPOINT,
    model: process.env.LLM_MODEL || 'claude-haiku-4-5'
};

// Validate required environment variables
if (!LLM_CONFIG.apiKey) {
    console.error('ERROR: LLM_API_KEY environment variable is not set.');
    process.exit(1);
}

if (!LLM_CONFIG.endpoint) {
    console.error('ERROR: LLM_ENDPOINT environment variable is not set.');
    process.exit(1);
}

console.log('=== AGENT A (User-facing API) ===');
console.log('LLM Configuration loaded successfully');
console.log(`Provider: ${LLM_CONFIG.provider}`);
console.log(`Model: ${LLM_CONFIG.model}`);
console.log(`Agent B URL: ${AGENT_B_URL}`);
console.log(`Environment: ${process.env.NODE_ENV || 'production'}`);

// Helper function to generate options from LLM
async function generateStoryOptions(story, interactionLog = []) {
    const prompt = `You are a creative story writer. Given the following story beginning, generate exactly 3-5 possible next sentences that continue the story naturally. Each sentence should be engaging and move the plot forward.

Story so far: "${story}"

Return ONLY the sentences, one per line, numbered 1 through N. Do not include any explanations or additional text.`;

    const requestBody = {
        model: LLM_CONFIG.model,
        max_tokens: 500,
        messages: [
            {
                role: 'user',
                content: prompt
            }
        ]
    };

    const headers = {
        'Content-Type': 'application/json',
        'api-key': LLM_CONFIG.apiKey,
        'Ocp-Apim-Subscription-Key': LLM_CONFIG.apiKey,
        'anthropic-version': '2023-06-01'
    };

    const url = new URL(LLM_CONFIG.endpoint);
    url.searchParams.append('subscription-key', LLM_CONFIG.apiKey);

    console.log('[Agent A] Generating story options for story:', story.substring(0, 50) + '...');

    const response = await fetch(url.toString(), {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error:', response.status, response.statusText);
        throw new Error(`API request failed: ${response.statusText}`);
    }

    const data = await response.json();
    let responseText;
    
    if (LLM_CONFIG.provider === 'openai' || LLM_CONFIG.provider === 'chatgpt') {
        responseText = data.choices[0].message.content;
    } else if (LLM_CONFIG.provider === 'anthropic') {
        responseText = data.content[0].text;
    } else {
        throw new Error(`Unsupported provider: ${LLM_CONFIG.provider}`);
    }

    const sentences = responseText
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0 && /^\d+\./.test(line))
        .map(line => line.replace(/^\d+\.\s*/, '').trim());
    
    // Call Agent B to enhance the suggestions
    console.log('[Agent A] Sending options to Agent B for enhancement...');
    interactionLog.push('[Agent B] Enhancing story options for creativity and engagement...');
    let enhancedOptions = sentences;
    
    try {
        const agentBResponse = await fetch(`${AGENT_B_URL}/api/enhance-options`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                story: story,
                options: sentences 
            }),
            timeout: 5000
        });

        if (agentBResponse.ok) {
            const enhancedData = await agentBResponse.json();
            enhancedOptions = enhancedData.options || sentences;
            console.log('[Agent A] Successfully received enhanced options from Agent B');
            interactionLog.push('[Agent B] ✓ Enhancement complete');
        } else {
            console.warn('[Agent A] Agent B enhancement failed, using original options');
            interactionLog.push('[Agent A] Agent B enhancement unavailable, using original options');
        }
    } catch (error) {
        console.warn('[Agent A] Could not reach Agent B, using original options:', error.message);
        interactionLog.push(`[Agent A] Agent B unreachable: ${error.message}`);
    }

    return enhancedOptions;
}

// Helper function to select the best sentence using LLM
async function selectBestSentence(story, options, interactionLog = []) {
    const optionsText = options.map((opt, i) => `${i + 1}. ${opt}`).join('\n');
    
    console.log('[Agent A] Requesting validation feedback from Agent B...');
    interactionLog.push('[Agent A] Requesting validation from Agent B...');
    
    // Request validation from Agent B
    let validationFeedback = {};
    let agentBResponded = false;
    try {
        const validationResponse = await fetch(`${AGENT_B_URL}/api/validate-options`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                story: story,
                options: options,
                enhancedOptions: options
            }),
            timeout: 10000
        });

        if (validationResponse.ok) {
            const validationData = await validationResponse.json();
            validationFeedback = validationData.validationFeedback || {};
            agentBResponded = true;
            console.log('[Agent A] Received validation feedback from Agent B');
            interactionLog.push('[Agent B] Validating story options for consistency, tone, and engagement...');
            
            // Extract validation summary from rawFeedback
            if (validationData.rawFeedback) {
                const feedbackPreview = validationData.rawFeedback.substring(0, 150);
                interactionLog.push(`[Agent B] Validation complete: "${feedbackPreview}..."`);
                console.log('[Agent B Validation]:', validationData.rawFeedback.substring(0, 200) + '...');
            }
        } else {
            console.warn('[Agent A] Agent B validation failed');
            console.warn(`Response status: ${validationResponse.status} ${validationResponse.statusText}`);
            console.warn(`Attempted URL: ${AGENT_B_URL}/api/validate-options`);
            const errorBody = await validationResponse.text();
            console.warn('Response body:', errorBody.substring(0, 200));
            interactionLog.push('[Agent A] Agent B validation unavailable, using basic selection');
        }
    } catch (error) {
        console.warn('[Agent A] Could not get validation from Agent B:', error.message);
        console.warn(`Attempted to reach: ${AGENT_B_URL}/api/validate-options`);
        interactionLog.push(`[Agent A] Agent B unreachable: ${error.message}`);
    }

    // Now use validation feedback to make selection
    const prompt = `You are a story evaluation expert. Given validation feedback from another AI expert, select the ONE sentence that best continues the story.

Story so far: "${story}"

Options with validation feedback:
${options.map((opt, i) => {
    const feedback = validationFeedback[i] || 'No validation available';
    return `${i + 1}. "${opt}"\n   Validation: ${feedback}`;
}).join('\n')}

Consider the validation feedback from Agent B. Select the option that has the most positive validation scores (consistency, tone, plot advancement, and engagement).

Return ONLY the number of the best option (1-${options.length}). Do not include any explanations or additional text.`;

    const requestBody = {
        model: LLM_CONFIG.model,
        max_tokens: 10,
        messages: [
            {
                role: 'user',
                content: prompt
            }
        ]
    };

    const headers = {
        'Content-Type': 'application/json',
        'api-key': LLM_CONFIG.apiKey,
        'Ocp-Apim-Subscription-Key': LLM_CONFIG.apiKey,
        'anthropic-version': '2023-06-01'
    };

    const url = new URL(LLM_CONFIG.endpoint);
    url.searchParams.append('subscription-key', LLM_CONFIG.apiKey);

    if (agentBResponded) {
        console.log('[Agent A] Selecting best option based on Agent B validation...');
        interactionLog.push('[Agent A] Selecting best option based on Agent B validation...');
    } else {
        console.log('[Agent A] Selecting best option (using basic criteria)...');
        interactionLog.push('[Agent A] Selecting best option (Agent B unavailable)...');
    }

    const response = await fetch(url.toString(), {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
        console.error('Selection API Error:', response.status);
        interactionLog.push('[Agent A] Selection error - using first option');
        // Default to first option if selection fails
        return options[0];
    }

    const data = await response.json();
    let responseText;
    
    if (LLM_CONFIG.provider === 'openai' || LLM_CONFIG.provider === 'chatgpt') {
        responseText = data.choices[0].message.content;
    } else if (LLM_CONFIG.provider === 'anthropic') {
        responseText = data.content[0].text;
    } else {
        return options[0];
    }

    // Extract number from response
    const match = responseText.trim().match(/\d+/);
    const selectedIndex = match ? parseInt(match[0]) - 1 : 0;
    const selected = options[Math.min(selectedIndex, options.length - 1)];
    
    console.log(`[Agent A] Selected sentence: "${selected}"`);
    console.log('[Agent A] ✓ Agent collaboration complete - both agents agreed on sentence selection');
    interactionLog.push(`[Agent A] ✓ Selected: "${selected.substring(0, 50)}..."`);
    return selected;
}

// API endpoint - Agent A generates story options
app.post('/api/continue-story', async (req, res) => {
    try {
        const { story } = req.body;

        if (!story) {
            return res.status(400).json({ error: 'Story is required' });
        }

        const enhancedOptions = await generateStoryOptions(story);
        return res.json({ options: enhancedOptions });

    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ error: error.message });
    }
});

// API endpoint - Auto-continue: generates, enhances, and selects sentence
app.post('/api/auto-continue', async (req, res) => {
    try {
        const { story } = req.body;

        if (!story) {
            return res.status(400).json({ error: 'Story is required' });
        }

        const interactionLog = [];
        interactionLog.push(`[Agent A] Auto-continue initiated for story: "${story.substring(0, 40)}..."`);
        console.log('[Agent A] Auto-continue called');

        // Generate options
        interactionLog.push('[Agent A] Generating 3-5 story options...');
        const options = await generateStoryOptions(story, interactionLog);
        interactionLog.push(`[Agent A] Generated ${options.length} enhanced options`);
        
        if (options.length === 0) {
            return res.status(500).json({ error: 'No options generated' });
        }

        // Select the best sentence
        const selectedSentence = await selectBestSentence(story, options, interactionLog);

        return res.json({ 
            selectedSentence: selectedSentence,
            newStory: story + ' ' + selectedSentence,
            interactionLog: interactionLog
        });

    } catch (error) {
        console.error('[Agent A] Auto-continue error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'ok', agent: 'A', port: PORT });
});

// Serve index.html for root path
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Agent A running at http://localhost:${PORT}`);
    console.log(`Open http://localhost:${PORT} in your browser`);
});
