// ─── read.Lab Content Script ───
// Transforms webpage text into bionic-style bold reading

(function () {
  'use strict';

  const MARKER = 'data-readlab';
  const MARKER_PROCESSED = 'data-readlab-processed';
  let isActive = false;
  let currentSettings = {
    enabled: false,
    intensity: 2,
    lineSpacing: 1.8,
    dimEnabled: true
  };

  // ─── Bionic conversion logic ───
  function getBoldLength(wordLen, intensity) {
    // intensity 1 = light, 2 = medium, 3 = heavy
    if (intensity === 1) {
      if (wordLen <= 2) return 1;
      if (wordLen <= 5) return 1;
      if (wordLen <= 8) return 2;
      return 3;
    } else if (intensity === 2) {
      if (wordLen <= 1) return 1;
      if (wordLen <= 3) return 1;
      if (wordLen <= 5) return 2;
      if (wordLen <= 8) return 3;
      return 4;
    } else {
      if (wordLen <= 1) return 1;
      if (wordLen <= 3) return 2;
      if (wordLen <= 5) return 3;
      if (wordLen <= 8) return 4;
      return 5;
    }
  }

  function bionicifyText(text, intensity) {
    return text.replace(/\b([a-zA-ZÀ-ÿ]+)\b/g, (match) => {
      const boldLen = getBoldLength(match.length, intensity);
      const bold = match.slice(0, boldLen);
      const rest = match.slice(boldLen);
      return `<span ${MARKER}="b" style="font-weight:700;color:inherit">${bold}</span><span ${MARKER}="r">${rest}</span>`;
    });
  }

  // ─── Target text elements ───
  const TEXT_SELECTORS = [
    'p', 'li', 'td', 'th', 'dd', 'dt',
    'blockquote', 'figcaption', 'caption',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'span', 'a', 'em', 'strong', 'b', 'i',
    'label', 'summary'
  ].join(',');

  // Elements to skip
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'MATH',
    'CODE', 'PRE', 'KBD', 'SAMP', 'VAR',
    'TEXTAREA', 'INPUT', 'SELECT', 'BUTTON',
    'IMG', 'VIDEO', 'AUDIO', 'CANVAS', 'IFRAME'
  ]);

  // ─── Walk and transform text nodes ───
  function processElement(el, intensity) {
    if (el.hasAttribute(MARKER_PROCESSED)) return;

    const walker = document.createTreeWalker(
      el,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
          if (parent.hasAttribute(MARKER)) return NodeFilter.FILTER_REJECT;
          if (parent.isContentEditable) return NodeFilter.FILTER_REJECT;
          if (node.textContent.trim().length === 0) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    const textNodes = [];
    let node;
    while (node = walker.nextNode()) {
      textNodes.push(node);
    }

    textNodes.forEach(textNode => {
      const text = textNode.textContent;
      if (!text.trim()) return;

      const converted = bionicifyText(text, intensity);
      if (converted === text) return;

      const wrapper = document.createElement('span');
      wrapper.setAttribute(MARKER, 'wrapper');
      wrapper.innerHTML = converted;
      textNode.parentNode.replaceChild(wrapper, textNode);
    });

    el.setAttribute(MARKER_PROCESSED, 'true');
  }

  // ─── Apply bionic to page ───
  function applyBionic(settings) {
    const elements = document.querySelectorAll(TEXT_SELECTORS);
    elements.forEach(el => {
      if (SKIP_TAGS.has(el.tagName)) return;
      if (el.closest('[contenteditable="true"]')) return;
      processElement(el, settings.intensity);
    });

    // Apply line spacing
    document.documentElement.style.setProperty(
      '--readlab-line-height',
      settings.lineSpacing
    );

    // Apply dim effect
    if (settings.dimEnabled) {
      document.documentElement.classList.add('readlab-dim');
    } else {
      document.documentElement.classList.remove('readlab-dim');
    }

    document.documentElement.classList.add('readlab-active');
  }

  // ─── Remove bionic from page ───
  function removeBionic() {
    // Restore original text from wrappers
    document.querySelectorAll(`[${MARKER}="wrapper"]`).forEach(wrapper => {
      const text = document.createTextNode(wrapper.textContent);
      wrapper.parentNode.replaceChild(text, wrapper);
    });

    // Clean up any remaining markers
    document.querySelectorAll(`[${MARKER_PROCESSED}]`).forEach(el => {
      el.removeAttribute(MARKER_PROCESSED);
    });

    document.documentElement.classList.remove('readlab-active', 'readlab-dim');
    document.documentElement.style.removeProperty('--readlab-line-height');
  }

  // ─── Toggle ───
  function toggle(settings) {
    if (settings.enabled) {
      // Remove existing first for clean re-apply
      removeBionic();
      applyBionic(settings);
      isActive = true;
    } else {
      removeBionic();
      isActive = false;
    }
  }

  // ─── Listen for messages from popup ───
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'updateSettings') {
      currentSettings = message.settings;
      toggle(currentSettings);
    }
    if (message.action === 'toggle') {
      currentSettings.enabled = !currentSettings.enabled;
      chrome.storage.sync.set(currentSettings);
      toggle(currentSettings);
    }
  });

  // ─── Keyboard shortcut: Alt + R ───
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.key === 'r') {
      e.preventDefault();
      currentSettings.enabled = !currentSettings.enabled;
      chrome.storage.sync.set(currentSettings);
      toggle(currentSettings);
    }
  });

  // ─── Init: load saved settings ───
  chrome.storage.sync.get({
    enabled: false,
    intensity: 2,
    lineSpacing: 1.8,
    dimEnabled: true
  }, (settings) => {
    currentSettings = settings;
    if (settings.enabled) {
      toggle(settings);
    }
  });

  // ─── Observe DOM changes for dynamic content ───
  const observer = new MutationObserver((mutations) => {
    if (!isActive) return;

    let hasNewNodes = false;
    mutations.forEach(mutation => {
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE && !node.hasAttribute(MARKER)) {
          hasNewNodes = true;
        }
      });
    });

    if (hasNewNodes) {
      // Re-apply to new content
      requestAnimationFrame(() => applyBionic(currentSettings));
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

})();
