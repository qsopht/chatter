const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(cors());
app.use(express.json());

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

console.log('=== AGENT B (Enhancement Service) ===');
console.log('LLM Configuration loaded successfully');
console.log(`Provider: ${LLM_CONFIG.provider}`);
console.log(`Model: ${LLM_CONFIG.model}`);

// API endpoint - Agent B enhances story options
app.post('/api/enhance-options', async (req, res) => {
    try {
        const { story, options } = req.body;

        if (!options || !Array.isArray(options)) {
            return res.status(400).json({ error: 'Options array is required' });
        }

        console.log(`[Agent B] Received ${options.length} options to enhance`);
        console.log('[Agent B] Story context:', story.substring(0, 50) + '...');

        const optionsText = options.map((opt, i) => `${i + 1}. ${opt}`).join('\n');
        
        const prompt = `You are a story enhancement expert. Review these story continuation options and improve them to be more engaging, creative, and naturally flowing.

Story so far: "${story}"

Current options:
${optionsText}

Return ONLY the improved sentences, one per line, numbered 1 through ${options.length}. Make them more compelling and vivid while keeping the original meaning. Do not include any explanations or additional text.`;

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

        console.log('[Agent B] Calling LLM to enhance options...');

        const response = await fetch(url.toString(), {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[Agent B] API Error:', response.status, response.statusText);
            return res.status(response.status).json({ 
                error: `Enhancement failed: ${response.statusText}`
            });
        }

        const data = await response.json();
        let responseText;
        
        if (LLM_CONFIG.provider === 'openai' || LLM_CONFIG.provider === 'chatgpt') {
            responseText = data.choices[0].message.content;
        } else if (LLM_CONFIG.provider === 'anthropic') {
            responseText = data.content[0].text;
        } else {
            return res.status(500).json({ error: `Unsupported provider: ${LLM_CONFIG.provider}` });
        }

        const enhancedSentences = responseText
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0 && /^\d+\./.test(line))
            .map(line => line.replace(/^\d+\.\s*/, '').trim());

        // Fallback to original options if enhancement parsing fails
        const finalOptions = enhancedSentences.length > 0 ? enhancedSentences : options;
        
        console.log(`[Agent B] Enhanced ${finalOptions.length} options successfully`);
        return res.json({ options: finalOptions });

    } catch (error) {
        console.error('[Agent B] Server error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'ok', agent: 'B', port: PORT });
});

// API endpoint - Agent B validates and critiques options with detailed feedback
app.post('/api/validate-options', async (req, res) => {
    try {
        const { story, options, enhancedOptions } = req.body;

        if (!options || !Array.isArray(options)) {
            return res.status(400).json({ error: 'Options array is required' });
        }

        console.log(`[Agent B] Validating ${enhancedOptions.length} enhanced options`);
        console.log('[Agent B] Story context:', story.substring(0, 50) + '...');

        const optionsText = enhancedOptions
            .map((opt, i) => `${i + 1}. "${opt}"`)
            .join('\n');
        
        const prompt = `You are a story validation expert. Evaluate each of these story continuation options and provide detailed feedback.

Story so far: "${story}"

Enhanced options:
${optionsText}

For each option (1-${enhancedOptions.length}), evaluate it and provide:
1. Does it maintain narrative consistency? (yes/no)
2. Does it keep a consistent tone? (yes/no)
3. Does it advance the plot meaningfully? (yes/no)
4. Is it natural and engaging? (yes/no)
5. A brief reason why this option works or doesn't work

Format your response as:
OPTION 1: consistency=yes/no, tone=yes/no, plot=yes/no, engaging=yes/no, reason="..."
OPTION 2: consistency=yes/no, tone=yes/no, plot=yes/no, engaging=yes/no, reason="..."
And so on...`;

        const requestBody = {
            model: LLM_CONFIG.model,
            max_tokens: 600,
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

        console.log('[Agent B] Validating options with detailed evaluation...');

        const response = await fetch(url.toString(), {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[Agent B] Validation API Error:', response.status, response.statusText);
            return res.status(response.status).json({ 
                error: `Validation failed: ${response.statusText}`
            });
        }

        const data = await response.json();
        let responseText;
        
        if (LLM_CONFIG.provider === 'openai' || LLM_CONFIG.provider === 'chatgpt') {
            responseText = data.choices[0].message.content;
        } else if (LLM_CONFIG.provider === 'anthropic') {
            responseText = data.content[0].text;
        } else {
            return res.status(500).json({ error: `Unsupported provider: ${LLM_CONFIG.provider}` });
        }

        // Parse validation feedback
        const validationFeedback = {};
        const lines = responseText.split('\n');
        
        for (const line of lines) {
            if (line.includes('OPTION')) {
                const match = line.match(/OPTION\s+(\d+):\s*(.*)/);
                if (match) {
                    const optionNum = parseInt(match[1]) - 1;
                    validationFeedback[optionNum] = match[2];
                    console.log(`[Agent B] Option ${optionNum + 1} feedback: ${match[2].substring(0, 80)}...`);
                }
            }
        }
        
        return res.json({ 
            validationFeedback: validationFeedback,
            rawFeedback: responseText
        });

    } catch (error) {
        console.error('[Agent B] Validation error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Agent B running at http://localhost:${PORT}`);
});
