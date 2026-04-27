// DOM elements
const form = document.getElementById('storyForm');
const promptInput = document.getElementById('promptInput');
const sentenceCountInput = document.getElementById('sentenceCount');
const responseSection = document.getElementById('responseSection');
const errorMessage = document.getElementById('errorMessage');
const spinner = document.getElementById('spinner');
const submitButton = form.querySelector('button[type="submit"]');
const storySection = document.getElementById('storySection');
const storyContent = document.getElementById('storyContent');
const consolePanel = document.getElementById('consolePanel');
const consoleLogs = document.getElementById('consoleLogs');
const consoleClear = document.getElementById('consoleClear');

// Variables
let currentStory = '';
let optionsContainer = null;

// Console logging function
function addConsoleLog(message, type = 'info') {
    if (!consoleLogs) return; // Exit early if element doesn't exist
    
    const logDiv = document.createElement('div');
    logDiv.className = `console-log ${type}`;
    
    const timestamp = new Date().toLocaleTimeString();
    const timestampSpan = document.createElement('span');
    timestampSpan.className = 'timestamp';
    timestampSpan.textContent = `[${timestamp}]`;
    
    const messageSpan = document.createElement('span');
    messageSpan.textContent = message;
    
    logDiv.appendChild(timestampSpan);
    logDiv.appendChild(messageSpan);
    consoleLogs.appendChild(logDiv);
    
    // Auto-scroll to bottom
    consoleLogs.parentElement.scrollTop = consoleLogs.parentElement.scrollHeight;
}

// Clear console
function clearConsole() {
    consoleLogs.innerHTML = '';
    addConsoleLog('Console cleared', 'info');
}

// Show/hide loading spinner
function showLoading(show) {
    if (show) {
        spinner.style.display = 'block';
    } else {
        spinner.style.display = 'none';
    }
}

// Show/hide error message
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
}

function hideError() {
    errorMessage.style.display = 'none';
}

// Display story
function displayStory() {
    storyContent.textContent = currentStory;
    storySection.classList.add('show');
    if (consolePanel) {
        consolePanel.classList.add('show');
    }
}

// Update progress
function updateProgress(message) {
    let progressDiv = document.getElementById('generationProgress');
    if (!progressDiv) {
        progressDiv = document.createElement('div');
        progressDiv.id = 'generationProgress';
        progressDiv.style.textAlign = 'center';
        progressDiv.style.marginTop = '10px';
        progressDiv.style.color = '#666';
        storySection.appendChild(progressDiv);
    }
    progressDiv.textContent = message;
}

// Display final message
function displayFinalMessage(message) {
    const msgDiv = document.createElement('div');
    msgDiv.style.marginTop = '15px';
    msgDiv.style.padding = '10px';
    msgDiv.style.backgroundColor = '#d4edda';
    msgDiv.style.color = '#155724';
    msgDiv.style.borderRadius = '4px';
    msgDiv.style.textAlign = 'center';
    msgDiv.textContent = message;
    storySection.appendChild(msgDiv);
}

// Auto-continue story for multiple iterations
async function autoContinueStory(iterations) {
    for (let i = 0; i < iterations; i++) {
        try {
            addConsoleLog(`[Sentence ${i + 1}/${iterations}] Requesting auto-continue from Agent A...`, 'agent-a');
            updateProgress(`Generating sentence ${i + 1}/${iterations}...`);
            
            const res = await fetch('/api/auto-continue', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ story: currentStory })
            });

            if (!res.ok) {
                throw new Error(`API error: ${res.status}`);
            }

            const data = await res.json();
            
            if (data.interactionLog && Array.isArray(data.interactionLog)) {
                data.interactionLog.forEach(log => {
                    const logType = log.includes('[Agent B]') ? 'agent-b' : 'agent-a';
                    addConsoleLog(log, logType);
                });
            }

            if (data.newStory) {
                currentStory = data.newStory;
                displayStory();
            }

            // Delay before next request
            if (i < iterations - 1) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        } catch (error) {
            addConsoleLog(`Error generating sentence ${i + 1}: ${error.message}`, 'error');
            showError(`Error generating sentence: ${error.message}`);
            throw error;
        }
    }
}

// Form submission handler
form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const prompt = promptInput.value.trim();
    const sentenceCount = Math.min(Math.max(parseInt(sentenceCountInput.value) || 5, 1), 10);

    if (!prompt) {
        showError('Please enter a story prompt.');
        return;
    }

    // Initialize story with the prompt
    currentStory = prompt;
    
    showLoading(true);
    hideError();

    try {
        displayStory();
        promptInput.value = '';
        promptInput.disabled = true;
        sentenceCountInput.disabled = true;
        submitButton.disabled = true;
        
        addConsoleLog('Story generation started', 'info');
        
        // Auto-generate sentences based on user input
        await autoContinueStory(sentenceCount);
        
        addConsoleLog('Story generation completed!', 'info');
        displayFinalMessage('✓ Story generation complete!');
        
        promptInput.disabled = false;
        sentenceCountInput.disabled = false;
        submitButton.disabled = false;
    } catch (error) {
        showError(`Error: ${error.message}`);
        addConsoleLog(`Error: ${error.message}`, 'error');
        promptInput.disabled = false;
        sentenceCountInput.disabled = false;
        submitButton.disabled = false;
    } finally {
        showLoading(false);
    }
});

// Clear console button listener
if (consoleClear) {
    consoleClear.addEventListener('click', clearConsole);
}
