/* ==========================================================================
   RegexFocus — Core Logic + WebLLM AI Integration
   ========================================================================== */

// --- Quick Pattern Definitions ---
const QUICK_PATTERNS = [
  { pattern: '\\d+', label: '\\d+', desc: 'Numbers' },
  { pattern: '\\w+', label: '\\w+', desc: 'Words' },
  { pattern: '^\\s*$', label: 'empty', desc: 'Empty or Whitespace' },
  { pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', label: 'email', desc: 'Email Address' },
  { pattern: 'https?://[\\w\\-._~:/?#\\[\\]@!$&\'()*+,;=%]+', label: 'url', desc: 'Web URL' },
  { pattern: '\\b\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\b', label: 'ipv4', desc: 'IPv4 Address' },
  { pattern: '(?:[A-Fa-f0-9]{1,4}:){7}[A-Fa-f0-9]{1,4}', label: 'ipv6', desc: 'IPv6 Address' },
  { pattern: '#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})', label: 'hex', desc: 'Hex Color' },
  { pattern: '\\d{4}-\\d{2}-\\d{2}', label: 'date', desc: 'ISO Date (YYYY-MM-DD)' },
  { pattern: '^\\+?\\d{1,3}[-.\\s]?\\(?\\d{1,4}\\)?[-.\\s]?\\d{1,4}[-.\\s]?\\d{1,9}$', label: 'phone', desc: 'Phone Number' },
  { pattern: '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$', label: 'uuid', desc: 'UUIDv4' },
  { pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}$', label: 'password', desc: 'Strong Password (8+ chars, 1 upper, 1 lower, 1 num, 1 spec)' },
  { pattern: '<([a-z]+)([^<]+)*(?:>(.*)<\\/\\1>|\\s+/>)', label: 'html', desc: 'HTML Tag' },
  { pattern: '^(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|6(?:011|5[0-9][0-9])[0-9]{12}|3[47][0-9]{13}|3(?:0[0-5]|[68][0-9])[0-9]{11}|(?:2131|1800|35\\d{3})\\d{11})$', label: 'credit', desc: 'Credit Card' },
  { pattern: '^[a-zA-Z0-9\\-_]+?\\.[a-zA-Z0-9\\-_]+?\\.([a-zA-Z0-9\\-_]+)?$', label: 'jwt', desc: 'JWT Token' },
  { pattern: '^\\$?\\d+(,\\d{3})*(\\.\\d*)?$', label: 'price', desc: 'Currency/Price' },
  { pattern: '^[a-zA-Z0-9_-]{3,16}$', label: 'user', desc: 'Username (3-16 chars)' },
  { pattern: '^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$', label: 'mac', desc: 'MAC Address' },
];

// --- AI Configuration ---
const AI_MODEL = 'Phi-3.5-mini-instruct-q4f16_1-MLC';
const AI_SYSTEM_PROMPT = `You are an expert regex generation API.
You must follow these strict output rules:
1. First, you MUST analyze the requirements step-by-step inside <thinking> tags. Break down the logic carefully, paying special attention to optional characters, OR conditions (using non-capturing groups), and character exclusions.
2. After the thinking block, you must output ONLY the requested regular expression INSIDE a markdown code block.
3. Do not include greetings, concluding remarks, or any conversational text outside the XML tags and the code block.

Example Request:
Create a regex that starts with exactly 2 lowercase letters, followed by an optional underscore "_", followed by either exactly 3 numbers OR the word "PASS", and ends with a single uppercase letter excluding "A" and "Z".

Example Response:
<thinking>
1. Start of string: ^
2. Exactly 2 lowercase letters: [a-z]{2}
3. Optional underscore: _?
4. Either 3 numbers OR the word "PASS": I need a non-capturing group for this alternation. (?:\\d{3}|PASS)
5. Ends with a single uppercase letter excluding A and Z: The uppercase alphabet is A-Z. Excluding A and Z leaves B-Y. So, [B-Y]. Alternatively, [^A-Z] is wrong because it allows symbols. Correct is [B-Y] or (?![AZ])[A-Z]. Let's use [B-Y] for simplicity.
6. End of string: $
7. Combine: ^[a-z]{2}_?(?:\\d{3}|PASS)[B-Y]$
</thinking>
\`\`\`regex
^[a-z]{2}_?(?:\d{3}|PASS)[B-Y]$
\`\`\``;

// --- DOM References ---
const regexInput = document.getElementById('regexInput');
const flagsInput = document.getElementById('flagsInput');
const testInput = document.getElementById('testInput');
const testDisplay = document.getElementById('testDisplay');
const matchCounter = document.getElementById('matchCounter');
const matchList = document.getElementById('matchList');
const statusDot = document.getElementById('statusDot');
const flagBtns = document.querySelectorAll('.flag-btn');
const patternGrid = document.getElementById('patternGrid');

// AI DOM
const aiToggle = document.getElementById('aiToggle');
const aiBody = document.getElementById('aiBody');
const aiInput = document.getElementById('aiInput');
const aiGenerate = document.getElementById('aiGenerate');
const aiSpinner = document.getElementById('aiSpinner');
const aiProgress = document.getElementById('aiProgress');
const aiProgressBar = document.getElementById('aiProgressBar');
const aiProgressText = document.getElementById('aiProgressText');
const aiError = document.getElementById('aiError');

// --- State ---
let debounceTimer = null;
let aiEngine = null;
let aiLoading = false;
let aiReady = false;

// --- Build Quick Pattern Buttons ---
function buildPatternButtons() {
  patternGrid.innerHTML = '';
  QUICK_PATTERNS.forEach(p => {
    const btn = document.createElement('button');
    btn.className = 'pattern-btn';
    btn.textContent = p.label;
    btn.title = p.desc;
    btn.addEventListener('click', () => {
      regexInput.value = p.pattern;
      regexInput.focus();
      scheduleExecution();
    });
    patternGrid.appendChild(btn);
  });
}

// --- Utility: Escape HTML ---
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// --- Core: Execute Regex ---
function executeRegex() {
  const pattern = regexInput.value;
  const flags = flagsInput.value;
  const text = testInput.value;

  if (!pattern) {
    statusDot.className = 'status-dot';
    testDisplay.textContent = text;
    matchCounter.textContent = '0 matches';
    matchCounter.classList.remove('has-matches');
    matchList.innerHTML = '<li class="match-empty">Matches will appear here</li>';
    return;
  }

  let regex;
  try {
    regex = new RegExp(pattern, flags);
    statusDot.className = 'status-dot valid';
  } catch (e) {
    statusDot.className = 'status-dot invalid';
    testDisplay.textContent = text;
    matchCounter.textContent = 'Invalid regex';
    matchCounter.classList.remove('has-matches');
    matchList.innerHTML = `<li class="match-empty" style="color: var(--error);">${escapeHTML(e.message)}</li>`;
    return;
  }

  if (regex.global && regex.test('') && pattern === '') {
    testDisplay.textContent = text;
    return;
  }

  const matches = [];
  let highlighted = '';
  let lastIndex = 0;

  if (regex.global) {
    let match;
    regex.lastIndex = 0;
    while ((match = regex.exec(text)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex++;
        continue;
      }
      matches.push({ value: match[0], index: match.index });
      highlighted += escapeHTML(text.slice(lastIndex, match.index));
      highlighted += `<span class="match-highlight">${escapeHTML(match[0])}</span>`;
      lastIndex = match.index + match[0].length;
    }
    highlighted += escapeHTML(text.slice(lastIndex));
  } else {
    const match = regex.exec(text);
    if (match && match[0].length > 0) {
      matches.push({ value: match[0], index: match.index });
      highlighted += escapeHTML(text.slice(0, match.index));
      highlighted += `<span class="match-highlight">${escapeHTML(match[0])}</span>`;
      highlighted += escapeHTML(text.slice(match.index + match[0].length));
    } else {
      highlighted = escapeHTML(text);
    }
  }

  testDisplay.innerHTML = highlighted || escapeHTML(text);

  const count = matches.length;
  matchCounter.textContent = `${count} match${count !== 1 ? 'es' : ''}`;
  matchCounter.classList.toggle('has-matches', count > 0);

  if (count === 0) {
    matchList.innerHTML = '<li class="match-empty">No matches</li>';
  } else {
    const maxShow = 50;
    const items = matches.slice(0, maxShow).map((m, i) => {
      const delay = Math.min(i * 30, 300);
      return `<li class="match-item" style="animation-delay: ${delay}ms">
        <span class="match-index">#${i + 1}</span>${escapeHTML(m.value)}
      </li>`;
    });
    if (count > maxShow) {
      items.push(`<li class="match-empty">...and ${count - maxShow} more</li>`);
    }
    matchList.innerHTML = items.join('');
  }
}

function scheduleExecution() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(executeRegex, 80);
}

function syncScroll() {
  testDisplay.scrollTop = testInput.scrollTop;
  testDisplay.scrollLeft = testInput.scrollLeft;
}

// --- Flag Buttons ---
function syncFlagsFromButtons() {
  let flags = '';
  flagBtns.forEach(btn => {
    if (btn.classList.contains('active')) {
      flags += btn.dataset.flag;
    }
  });
  flagsInput.value = flags;
  scheduleExecution();
}

function syncButtonsFromFlags() {
  const flags = flagsInput.value;
  flagBtns.forEach(btn => {
    btn.classList.toggle('active', flags.includes(btn.dataset.flag));
  });
}

flagBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    btn.classList.toggle('active');
    syncFlagsFromButtons();
  });
});

flagsInput.addEventListener('input', () => {
  syncButtonsFromFlags();
  scheduleExecution();
});

regexInput.addEventListener('input', scheduleExecution);
testInput.addEventListener('input', scheduleExecution);
testInput.addEventListener('scroll', syncScroll);

// =========================================================================
// AI — WebLLM Integration
// =========================================================================

// --- AI: Show/Hide helpers ---
function showElement(el) { el.classList.remove('hidden'); }
function hideElement(el) { el.classList.add('hidden'); }

function showAIError(message) {
  aiError.textContent = message;
  showElement(aiError);
}

function hideAIError() {
  hideElement(aiError);
}

// --- AI: Check WebGPU support ---
function checkWebGPU() {
  return !!navigator.gpu;
}

// --- AI: Load engine ---
async function loadAIEngine() {
  if (aiEngine || aiLoading) return;

  if (!checkWebGPU()) {
    showAIError('⚠ Your browser does not support WebGPU. Use Chrome 113+ or Edge 113+ to enable AI.');
    return;
  }

  aiLoading = true;
  hideAIError();
  showElement(aiProgress);
  aiProgressBar.style.width = '0%';
  aiProgressText.textContent = 'Starting model download...';

  try {
    // Dynamic import — only load WebLLM when needed
    const { CreateMLCEngine } = await import('https://esm.run/@mlc-ai/web-llm');

    aiEngine = await CreateMLCEngine(AI_MODEL, {
      initProgressCallback: (progress) => {
        // Parse progress percentage from the text if available
        const percentMatch = progress.text.match(/(\d+)%/);
        if (percentMatch) {
          aiProgressBar.style.width = percentMatch[1] + '%';
        }
        // Shorten progress text for display
        let displayText = progress.text;
        if (displayText.length > 80) {
          displayText = displayText.substring(0, 77) + '...';
        }
        aiProgressText.textContent = displayText;
      },
    });

    aiProgressBar.style.width = '100%';
    aiProgressText.textContent = '✓ Model ready';
    aiReady = true;
    aiLoading = false;
    aiGenerate.disabled = false;

    // Hide progress after a moment
    setTimeout(() => hideElement(aiProgress), 1500);

  } catch (err) {
    aiLoading = false;
    hideElement(aiProgress);
    showAIError(`Error loading model: ${err.message}`);
    console.error('WebLLM load error:', err);

    // Reset toggle state
    aiToggle.classList.remove('active');
    aiToggle.textContent = 'OFF';
  }
}

// --- AI: Clean regex output from LLM ---
function cleanRegexOutput(raw) {
  // Try to find a markdown code block and extract only its contents
  const codeBlockMatch = raw.match(/```(?:regex|javascript|js)?\n?([\s\S]*?)```/i);
  let cleaned = codeBlockMatch ? codeBlockMatch[1] : raw;

  // Clean up whitespace
  cleaned = cleaned.trim();

  // Sometimes models ignore the code block and prefix with conversational text
  cleaned = cleaned.replace(/^(here is the|the following|the regular expression|regex).*:\s*/i, '');

  // Remove single backticks if they wrapped the code instead of triple backticks
  cleaned = cleaned.replace(/^`|`$/g, '');

  // Remove surrounding quotes
  cleaned = cleaned.replace(/^["'](.*)["']$/, '$1');

  // Remove /pattern/flags format
  const regexLiteral = cleaned.match(/^\/(.+)\/[gimsuy]*$/);
  if (regexLiteral) {
    cleaned = regexLiteral[1];
  }

  // Take only the first line if multiple lines
  cleaned = cleaned.split('\n')[0].trim();

  return cleaned;
}

// --- AI: Generate regex ---
async function generateRegex() {
  if (!aiReady || !aiEngine) return;

  const userPrompt = aiInput.value.trim();
  if (!userPrompt) {
    showAIError('Write a description of the pattern you need.');
    return;
  }

  hideAIError();

  // Set loading state
  const generateText = aiGenerate.querySelector('.ai-generate-text');
  generateText.textContent = 'Generating...';
  showElement(aiSpinner);
  aiGenerate.disabled = true;
  aiGenerate.classList.add('loading');

  try {
    const reply = await aiEngine.chat.completions.create({
      messages: [
        { role: 'system', content: AI_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.1,
      max_tokens: 500,
    });

    const rawOutput = reply.choices[0].message.content;
    const cleanedRegex = cleanRegexOutput(rawOutput);

    // Validate the regex before inserting
    try {
      new RegExp(cleanedRegex);
      regexInput.value = cleanedRegex;
      scheduleExecution();
    } catch (regexErr) {
      // Still insert it but show a warning
      regexInput.value = cleanedRegex;
      scheduleExecution();
      showAIError(`⚠ AI generated a regex that might have errors: ${regexErr.message}`);
    }

  } catch (err) {
    showAIError(`Error generating: ${err.message}`);
    console.error('WebLLM generate error:', err);
  } finally {
    // Reset button state
    generateText.textContent = 'Generate Regex';
    hideElement(aiSpinner);
    aiGenerate.disabled = false;
    aiGenerate.classList.remove('loading');
  }
}

// --- AI: Toggle ON/OFF ---
aiToggle.addEventListener('click', () => {
  const isActive = aiToggle.classList.toggle('active');

  if (isActive) {
    aiToggle.textContent = 'ON';
    showElement(aiBody);
    loadAIEngine();
  } else {
    aiToggle.textContent = 'OFF';
    hideElement(aiBody);
    hideAIError();
  }
});

// --- AI: Generate button ---
aiGenerate.addEventListener('click', generateRegex);

// --- AI: Enter key in textarea ---
aiInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (aiReady && !aiGenerate.disabled) {
      generateRegex();
    }
  }
});

// --- Init ---
buildPatternButtons();
executeRegex();
