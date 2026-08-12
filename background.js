/* ============================================================
   RedirectRules — URL Redirect Manager
   Background Service Worker
   ============================================================ */

const STORAGE_KEY = 'redirectRules';
const RULE_ID_OFFSET = 1000; // DNR rule IDs start here

// Initialize on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(STORAGE_KEY, (result) => {
    if (!result[STORAGE_KEY]) {
      chrome.storage.local.set({ [STORAGE_KEY]: [] });
    }
  });
});

// Listen for rule changes from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'UPDATE_RULES') {
    applyRules(message.rules).then(() => {
      sendResponse({ success: true });
    }).catch((err) => {
      sendResponse({ success: false, error: err.message });
    });
    return true; // async response
  }

  if (message.type === 'GET_ACTIVE_RULES') {
    chrome.declarativeNetRequest.getDynamicRules((rules) => {
      sendResponse({ rules });
    });
    return true;
  }

  if (message.type === 'TEST_URL') {
    testUrl(message.url, message.rules).then((result) => {
      sendResponse(result);
    });
    return true;
  }
});

// Apply rules to Chrome's declarativeNetRequest
async function applyRules(userRules) {
  // Get current dynamic rules to remove them
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules.map(r => r.id);

  // Build new DNR rules from enabled user rules
  const addRules = [];
  userRules.forEach((rule, index) => {
    if (!rule.enabled || !rule.pattern || !rule.destination) return;

    const ruleId = RULE_ID_OFFSET + index;
    const dnrRule = {
      id: ruleId,
      priority: rule.priority || 1,
      action: {
        type: 'redirect',
        redirect: {}
      },
      condition: {
        resourceTypes: ['main_frame', 'sub_frame', 'xmlhttprequest', 'script', 'stylesheet', 'image', 'font', 'media', 'other']
      }
    };

    // Handle destination
    if (rule.useRegexSubstitution && rule.matchType === 'regex') {
      dnrRule.action.redirect.regexSubstitution = rule.destination;
    } else {
      dnrRule.action.redirect.url = rule.destination;
    }

    // Handle match pattern
    if (rule.matchType === 'regex') {
      dnrRule.condition.regexFilter = rule.pattern;
    } else if (rule.matchType === 'wildcard') {
      // Convert wildcard to regex: * → .*, ? → .
      const regexPattern = rule.pattern
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*')
        .replace(/\?/g, '.');
      dnrRule.condition.regexFilter = regexPattern;
    } else {
      // Exact match — use urlFilter
      dnrRule.condition.urlFilter = rule.pattern;
    }

    addRules.push(dnrRule);
  });

  // Apply changes
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules
  });

  // Update badge
  const activeCount = addRules.length;
  chrome.action.setBadgeText({ text: activeCount > 0 ? String(activeCount) : '' });
  chrome.action.setBadgeBackgroundColor({ color: '#10b981' });
}

// Test a URL against rules (without actually redirecting)
async function testUrl(url, rules) {
  for (const rule of rules) {
    if (!rule.enabled || !rule.pattern || !rule.destination) continue;

    let matches = false;
    let redirectTo = rule.destination;

    if (rule.matchType === 'regex') {
      try {
        const regex = new RegExp(rule.pattern);
        const match = url.match(regex);
        if (match) {
          matches = true;
          if (rule.useRegexSubstitution) {
            redirectTo = url.replace(regex, rule.destination);
          }
        }
      } catch (e) {
        continue;
      }
    } else if (rule.matchType === 'wildcard') {
      const regexPattern = rule.pattern
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*')
        .replace(/\?/g, '.');
      try {
        const regex = new RegExp('^' + regexPattern + '$', 'i');
        matches = regex.test(url);
      } catch (e) {
        continue;
      }
    } else {
      matches = url.includes(rule.pattern);
    }

    if (matches) {
      return { matched: true, ruleName: rule.name, redirectTo };
    }
  }

  return { matched: false };
}

// Listen for storage changes to keep rules in sync
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[STORAGE_KEY]) {
    applyRules(changes[STORAGE_KEY].newValue || []);
  }
});
