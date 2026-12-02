import { parseThemeLayers, wrapThemeCssLayer } from './themeCssLayerBlocks';

const USER_BUBBLE_NTH_PATTERN = /\.bubble\.user:(?:nth-child|nth-of-type)\(\s*([2-6])n(?:\s*([+-])\s*(\d+))?\s*\)/g;
const ANIMATION_ALIASES: Record<string, string> = {
  'bubble-float-up': 'messageLift',
  'bubble-float-in': 'messageLift',
  'bubble-rise': 'messageLift',
  'bubble-fade-up': 'fadeInUp',
  'bubble-breathe': 'softPulse'
};
const THEME_VARIABLE_ALIASES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['--bg', ['--chat-bg', '--cool-bg']],
  ['--surface', ['--cool-surface']],
  ['--surface-solid', ['--cool-surface-solid']],
  ['--surface-deep', ['--cool-surface-deep']],
  ['--border', ['--cool-border']],
  ['--border-hover', ['--cool-border-hover']],
  ['--text', ['--cool-text']],
  ['--text-soft', ['--cool-text-soft']],
  ['--text-muted', ['--cool-text-muted']],
  ['--accent', ['--cool-accent']],
  ['--accent-soft', ['--cool-accent-soft']],
  ['--accent-glow', ['--cool-accent-glow']]
];
const PROTECTED_THEME_SHELL_SELECTORS = [
  '.app-shell',
  '.app-shell.chat',
  '.app-shell.collection',
  '.app-stage',
  '.app-shell .app-stage',
  '.app-shell.chat .app-stage',
  '.app-shell.collection .app-stage',
  '.world-stack',
  '.app-shell .world-stack',
  '.app-shell.chat .world-stack',
  '.app-shell.collection .world-stack',
  '.world-frame',
  '.world',
  '.world-chat',
  '.world-collection'
] as const;
const SHELL_FILTER_PROPERTIES = new Set(['filter', 'backdrop-filter', '-webkit-backdrop-filter']);
const PROTECTED_COMPOSER_SHELL_TOKENS = [
  '.chat-composer',
  '.chat-box-shell',
  '.chat-box-main',
  '.chat-box'
] as const;
const PROTECTED_COMPOSER_CONTROL_TOKENS = [
  '.send-btn',
  '.composer-slot-btn'
] as const;
const PROTECTED_COMPOSER_SHELL_PROPERTIES = new Set([
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'inset',
  'inset-block',
  'inset-inline',
  'inset-block-start',
  'inset-block-end',
  'inset-inline-start',
  'inset-inline-end',
  'transform',
  'translate',
  'rotate',
  'scale',
  'transform-origin',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'display',
  'flex',
  'flex-basis',
  'flex-grow',
  'flex-shrink',
  'align-self',
  'justify-self',
  'place-self',
  'order',
  'gap',
  'row-gap',
  'column-gap',
  'overflow',
  'overflow-x',
  'overflow-y'
]);
const PROTECTED_COMPOSER_CONTROL_PROPERTIES = new Set([
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'inset',
  'inset-block',
  'inset-inline',
  'inset-block-start',
  'inset-block-end',
  'inset-inline-start',
  'inset-inline-end',
  'transform',
  'translate',
  'rotate',
  'scale',
  'transform-origin',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'flex',
  'flex-basis',
  'flex-grow',
  'flex-shrink',
  'align-self',
  'justify-self',
  'place-self',
  'order'
]);
const PROTECTED_SHELF_TAB_CHROME_TOKENS = [
  '.collection-shelf-tab-row',
  '.shelf-tab',
  '.shelf-tab-icon'
] as const;
const PROTECTED_SHELF_TAB_CHROME_PROPERTIES = new Set([
  'background',
  'background-color',
  'background-image',
  'border',
  'border-color',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'box-shadow',
  'filter',
  'backdrop-filter',
  '-webkit-backdrop-filter',
  'outline',
  'outline-color',
  'outline-offset',
  'outline-width'
]);
function toCycleIndex(step: number, sign?: string, rawOffset?: string) {
  const offset = rawOffset ? Number(rawOffset) * (sign === '-' ? -1 : 1) : 0;
  return ((offset - 1) % step + step) % step;
}

function escapeCssProperty(property: string) {
  return property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mirrorThemeVariableAliases(cssText: string) {
  return cssText.replace(/\{([^{}]*)\}/g, (match, body: string) => {
    let nextBody = body;

    THEME_VARIABLE_ALIASES.forEach(([source, aliases]) => {
      const declarationPattern = new RegExp(`(${escapeCssProperty(source)}\\s*:\\s*([^;{}]+);)`, 'gi');
      const sourceDeclarations = Array.from(body.matchAll(declarationPattern));
      if (sourceDeclarations.length === 0) return;

      const aliasDeclarations = aliases
        .filter((alias) => {
          const aliasPattern = new RegExp(`(?:^|[;\\s])${escapeCssProperty(alias)}\\s*:`, 'i');
          return !aliasPattern.test(body);
        })
        .map((alias) => `${alias}: ${sourceDeclarations[sourceDeclarations.length - 1]?.[2]?.trim()};`)
        .join(' ');

      if (!aliasDeclarations) return;
      nextBody = nextBody.replace(declarationPattern, `$1 ${aliasDeclarations}`);
    });

    return `{${nextBody}}`;
  });
}

function normalizeSelector(selector: string) {
  return selector.trim().replace(/\s+/g, ' ');
}

function matchesProtectedShellSelector(selector: string) {
  const normalized = normalizeSelector(selector);
  return PROTECTED_THEME_SHELL_SELECTORS.some((protectedSelector) => {
    if (normalized === protectedSelector) return true;
    if (!normalized.startsWith(protectedSelector)) return false;
    const remainder = normalized.slice(protectedSelector.length);
    if (!remainder) return true;
    if (![':', '[', '.'].includes(remainder[0])) return false;
    return !/[ >+~]/.test(remainder);
  });
}

function stripDangerousShellFilters(cssText: string) {
  return cssText.replace(/([^{}]+)\{([^{}]*)\}/g, (match, selectorGroup: string, declarations: string) => {
    const selectors = selectorGroup.split(',').map((selector) => normalizeSelector(selector));
    if (!selectors.some((selector) => matchesProtectedShellSelector(selector))) {
      return match;
    }

    const nextDeclarations = declarations
      .split(';')
      .map((declaration) => declaration.trim())
      .filter(Boolean)
      .filter((declaration) => {
        const property = declaration.split(':')[0]?.trim().toLowerCase();
        return property ? !SHELL_FILTER_PROPERTIES.has(property) : false;
      })
      .join('; ');

    return `${selectorGroup}{${nextDeclarations}${nextDeclarations ? ';' : ''}}`;
  });
}

function matchesProtectedComposerToken(selector: string, tokens: readonly string[]) {
  const normalized = normalizeSelector(selector);
  return tokens.some((token) => {
    if (!normalized.includes(token)) return false;
    return true;
  });
}

function stripProtectedComposerGeometry(cssText: string) {
  return cssText.replace(/([^{}]+)\{([^{}]*)\}/g, (match, selectorGroup: string, declarations: string) => {
    const selectors = selectorGroup.split(',').map((selector) => normalizeSelector(selector));
    const hitsControl = selectors.some((selector) => matchesProtectedComposerToken(selector, PROTECTED_COMPOSER_CONTROL_TOKENS));
    const hitsShell = selectors.some((selector) => (
      matchesProtectedComposerToken(selector, PROTECTED_COMPOSER_SHELL_TOKENS)
      && !matchesProtectedComposerToken(selector, PROTECTED_COMPOSER_CONTROL_TOKENS)
    ));
    if (!hitsShell && !hitsControl) {
      return match;
    }

    const nextDeclarations = declarations
      .split(';')
      .map((declaration) => declaration.trim())
      .filter(Boolean)
      .filter((declaration) => {
        const property = declaration.split(':')[0]?.trim().toLowerCase();
        if (!property) return false;
        if (hitsShell && PROTECTED_COMPOSER_SHELL_PROPERTIES.has(property)) return false;
        if (hitsControl && PROTECTED_COMPOSER_CONTROL_PROPERTIES.has(property)) return false;
        return true;
      })
      .join('; ');

    return `${selectorGroup}{${nextDeclarations}${nextDeclarations ? ';' : ''}}`;
  });
}

function stripProtectedShelfTabChrome(cssText: string) {
  return cssText.replace(/([^{}]+)\{([^{}]*)\}/g, (match, selectorGroup: string, declarations: string) => {
    const selectors = selectorGroup.split(',').map((selector) => normalizeSelector(selector));
    const protectedSelectors = selectors.filter((selector) => (
      matchesProtectedComposerToken(selector, PROTECTED_SHELF_TAB_CHROME_TOKENS)
      && !selector.includes('.collection-shelf-tabs')
    ));
    if (protectedSelectors.length === 0) {
      return match;
    }

    const allowedSelectors = selectors.filter((selector) => !protectedSelectors.includes(selector));
    const nextDeclarations = declarations
      .split(';')
      .map((declaration) => declaration.trim())
      .filter(Boolean)
      .filter((declaration) => {
        const property = declaration.split(':')[0]?.trim().toLowerCase();
        return property ? !PROTECTED_SHELF_TAB_CHROME_PROPERTIES.has(property) : false;
      })
      .join('; ');

    const parts: string[] = [];
    if (allowedSelectors.length > 0) {
      parts.push(`${allowedSelectors.join(', ')}{${declarations.trim()}${declarations.trim().endsWith(';') ? '' : ';'}}`);
    }
    if (nextDeclarations) {
      parts.push(`${protectedSelectors.join(', ')}{${nextDeclarations};}`);
    }
    return parts.join('\n');
  });
}

function sanitizeThemeCssText(cssText: string) {
  const normalizedSelectors = cssText.replace(USER_BUBBLE_NTH_PATTERN, (_match, stepText: string, sign?: string, rawOffset?: string) => {
    const step = Number(stepText);
    const cycleIndex = toCycleIndex(step, sign, rawOffset);
    return `.msg-row.user[data-user-bubble-cycle${step}="${cycleIndex}"] .bubble.user`;
  });
  const normalizedVariables = mirrorThemeVariableAliases(normalizedSelectors);
  return stripProtectedShelfTabChrome(stripDangerousShellFilters(normalizedVariables));
}

export function normalizeThemeCssForRuntime(cssText: string) {
  if (!cssText.trim()) return '';

  const parsed = parseThemeLayers(cssText);
  const sanitizedRemainder = stripProtectedComposerGeometry(sanitizeThemeCssText(parsed.remainder));
  const sanitizedLayers = parsed.layers.map((layer) => {
    const sanitizedCss =
      layer.id === 'creative-raw-css'
        ? stripProtectedComposerGeometry(sanitizeThemeCssText(layer.cssText))
        : sanitizeThemeCssText(layer.cssText);
    return wrapThemeCssLayer(layer.id, sanitizedCss);
  }).filter(Boolean);
  const sanitizedCss = [sanitizedRemainder, ...sanitizedLayers].filter(Boolean).join('\n\n');

  return Object.entries(ANIMATION_ALIASES).reduce((nextCss, [alias, mapped]) => {
    if (nextCss.includes(`@keyframes ${alias}`)) return nextCss;
    return nextCss.replace(new RegExp(`\\b${alias}\\b`, 'g'), mapped);
  }, sanitizedCss);
}
