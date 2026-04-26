const form = document.getElementById('storyForm');
const promptInput = document.getElementById('promptInput');
const sentenceCountInput = document.getElementById('sentenceCount');
const responseSection = document.getElementById('responseSection');
const errorMessage = document.getElementById('errorMessage');
const spinner = document.getElementById('spinner');
const submitButton = form.querySelector('button[type="submit"]');
const storySection = document.getElementById('storySection');
const storyContent = document.getElementById('storyContent');

let currentStory = '';
let optionsContainer = null;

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
        
        // Auto-generate sentences based on user input
        await autoContinueStory(sentenceCount);
        
        promptInput.disabled = false;
        sentenceCountInput.disabled = false;
        submitButton.disabled = false;
    } catch (error) {
        showError(`Error: ${error.message}`);
        promptInput.disabled = false;
        sentenceCountInput.disabled = false;
        submitButton.disabled = false;
    } finally {
        showLoading(false);
    }
});

async function autoContinueStory(iterations) {
    for (let i = 0; i < iterations; i++) {
        try {
            updateProgress(`Generating sentence ${i + 1} of ${iterations}...`);
            showLoading(true);
            
            const res = await fetch('/api/auto-continue', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ story: currentStory })
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || `API request failed: ${res.statusText}`);
            }

            const data = await res.json();
            currentStory = data.newStory;
            displayStory();
            
            // Small delay between iterations for readability
            await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
            console.error('Auto-continue error:', error);
            throw error;
        } finally {
            showLoading(false);
        }
    }
    
    hideProgress();
    displayFinalMessage(`Story complete! ${iterations} sentences have been automatically generated.`);
}

async function fetchNextOptions() {
    // Deprecated - kept for backwards compatibility
    // Now using auto-continue instead
    return;
}

function displayOptions(options) {
    // Deprecated - no longer showing options in auto-continue mode
    return;
}

function displayStory() {
    storyContent.textContent = currentStory;
    storySection.classList.add('show');
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('show');
    responseSection.classList.add('show');
}

function hideError() {
    errorMessage.classList.remove('show');
    errorMessage.textContent = '';
}

function showLoading(isLoading) {
    submitButton.disabled = isLoading;
    if (isLoading) {
        spinner.classList.add('show');
    } else {
        spinner.classList.remove('show');
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function updateProgress(message) {
    let progressDiv = document.getElementById('progressDiv');
    if (!progressDiv) {
        progressDiv = document.createElement('div');
        progressDiv.id = 'progressDiv';
        progressDiv.style.marginTop = '15px';
        progressDiv.style.padding = '10px';
        progressDiv.style.backgroundColor = '#3a3a3a';
        progressDiv.style.borderRadius = '6px';
        progressDiv.style.color = '#87ceeb';
        progressDiv.style.fontSize = '14px';
        storySection.appendChild(progressDiv);
    }
    progressDiv.textContent = message;
}

function hideProgress() {
    const progressDiv = document.getElementById('progressDiv');
    if (progressDiv) {
        progressDiv.remove();
    }
}

function displayFinalMessage(message) {
    const msgDiv = document.createElement('div');
    msgDiv.style.marginTop = '20px';
    msgDiv.style.padding = '15px';
    msgDiv.style.backgroundColor = '#2a5a2a';
    msgDiv.style.borderRadius = '6px';
    msgDiv.style.color = '#90ee90';
    msgDiv.style.fontSize = '16px';
    msgDiv.style.textAlign = 'center';
    msgDiv.textContent = message;
    storySection.appendChild(msgDiv);
}
