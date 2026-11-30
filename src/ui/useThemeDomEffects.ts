import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { recordThemeSync } from '../app/developer/runtime-performance/runtimePerformanceDebug';
import { buildThemeBlankBaseCss } from '../engines/themeBlankBaseCss';
import { resolveThemeAssetUrls } from './themeAssetCss';
import { buildThemeDomSnapshot, shouldAnimateThemeTransition, type ThemeDomSnapshot } from './themeDomSteadyState';
import { hasCreativeBackgroundOverride } from './themeBackgroundOverride';
import { CHAT_THEME_PALETTE_SELECTOR, reconcileChatThemeVariables, scopeLegacyChatRootRules } from './chatThemePalette';
import type { ThemeState, ThemeVariables, World } from '../types/domain';

const THEME_TRANSITION_ENTER_MS = 96;
const THEME_TRANSITION_EXIT_MS = 140;
const STYLE_LAYER_ORDER = ['blank-base', 'preset', 'custom', 'generated'] as const;

export type ThemeTransitionPhase = 'enter' | 'exit' | null;

function layerIndex(layer: string) {
  const index = STYLE_LAYER_ORDER.indexOf(layer as (typeof STYLE_LAYER_ORDER)[number]);
  return index === -1 ? STYLE_LAYER_ORDER.length : index;
}

function ensureStyleTagOrder(styleTag: HTMLStyleElement, layer: string) {
  const currentIndex = layerIndex(layer);
  const nextSibling = Array.from(document.head.querySelectorAll<HTMLStyleElement>('style[data-polaris]'))
    .find((candidate) => candidate !== styleTag && layerIndex(candidate.dataset.polaris ?? '') > currentIndex);

  if (nextSibling && styleTag.nextSibling !== nextSibling) {
    document.head.insertBefore(styleTag, nextSibling);
    return;
  }

  if (!nextSibling && document.head.lastElementChild !== styleTag) {
    document.head.appendChild(styleTag);
  }
}

function syncStyleTag(layer: string, cssText: string, chatSkinActive = false) {
  if (typeof document === 'undefined') return;
  const selector = `style[data-polaris="${layer}"]`;
  const existing = document.head.querySelector<HTMLStyleElement>(selector);
  const isChatLayer = layer === 'preset' || layer === 'custom' || layer === 'generated';
  const runtimeCss = isChatLayer ? scopeLegacyChatRootRules(cssText) : cssText;
  if (!runtimeCss.trim()) {
    existing?.remove();
    return;
  }
  const styleTag = existing ?? (() => {
    const next = document.createElement('style');
    next.setAttribute('data-polaris', layer);
    return next;
  })();
  if (isChatLayer) {
    styleTag.media = chatSkinActive ? 'all' : 'not all';
  }
  ensureStyleTagOrder(styleTag, layer);
  if (styleTag.textContent !== runtimeCss) {
    styleTag.textContent = runtimeCss;
  }
}

function syncThemeVariables(nextVariables: ThemeVariables, prevVariables: ThemeVariables) {
  if (typeof document === 'undefined') return;
  // The chat palette must not change :root: that also colors Home and Settings.
  // CSSOM parses CSS values safely, including user-defined gradients and URLs.
  let paletteStyle = document.head.querySelector<HTMLStyleElement>('style[data-conflux-chat-palette]');
  if (!paletteStyle) {
    paletteStyle = document.createElement('style');
    paletteStyle.setAttribute('data-conflux-chat-palette', '');
    paletteStyle.textContent = `${CHAT_THEME_PALETTE_SELECTOR} {}`;
    document.head.appendChild(paletteStyle);
  }
  const rule = paletteStyle.sheet?.cssRules.item(0);
  if (!rule || !('style' in rule)) return;
  reconcileChatThemeVariables(
    nextVariables,
    prevVariables,
    (rule as CSSStyleRule).style,
    document.documentElement.style
  );
}

function countVariableChanges(nextVariables: ThemeVariables, prevVariables: ThemeVariables) {
  const keys = new Set([...Object.keys(nextVariables), ...Object.keys(prevVariables)]);
  let changed = 0;
  keys.forEach((key) => {
    if (nextVariables[key] !== prevVariables[key]) {
      changed += 1;
    }
  });
  return changed;
}

function resolveRewrittenLayers(previous: ThemeDomSnapshot | null, next: ThemeDomSnapshot) {
  if (!previous) {
    return ['preset', 'custom', 'generated'] as Array<'preset' | 'custom' | 'generated'>;
  }

  const rewrittenLayers: Array<'preset' | 'custom' | 'generated'> = [];
  if (previous.presetCss !== next.presetCss) rewrittenLayers.push('preset');
  if (previous.customCss !== next.customCss) rewrittenLayers.push('custom');
  if (previous.generatedCss !== next.generatedCss) rewrittenLayers.push('generated');
  return rewrittenLayers;
}

function resolveThemeSyncReasons(previous: ThemeDomSnapshot | null, next: ThemeDomSnapshot, varsChanged: number) {
  if (!previous) return ['initial'];

  const reasons: string[] = [];
  if (previous.activePresetId !== next.activePresetId) reasons.push('preset-id');
  if (varsChanged > 0) reasons.push('variables');
  if (previous.presetVisualFingerprint !== next.presetVisualFingerprint) reasons.push('preset-css');
  if (previous.customVisualFingerprint !== next.customVisualFingerprint) reasons.push('custom-css');
  if (previous.generatedVisualFingerprint !== next.generatedVisualFingerprint) reasons.push('generated-css');
  return reasons;
}

function applyThemeSnapshot(snapshot: ThemeDomSnapshot, prevVarsRef: { current: Record<string, string> }, chatSkinActive: boolean) {
  syncThemeVariables(snapshot.cssVariables, prevVarsRef.current);
  prevVarsRef.current = snapshot.cssVariables;
  syncStyleTag('preset', snapshot.presetCss, chatSkinActive);
  syncStyleTag('custom', snapshot.customCss, chatSkinActive);
  syncStyleTag('generated', snapshot.generatedCss, chatSkinActive);
}

async function resolveThemeSnapshotAssets(snapshot: ThemeDomSnapshot): Promise<ThemeDomSnapshot> {
  const [presetCss, customCss, generatedCss] = await Promise.all([
    resolveThemeAssetUrls(snapshot.presetCss),
    resolveThemeAssetUrls(snapshot.customCss),
    resolveThemeAssetUrls(snapshot.generatedCss)
  ]);
  if (
    presetCss === snapshot.presetCss
    && customCss === snapshot.customCss
    && generatedCss === snapshot.generatedCss
  ) {
    return snapshot;
  }
  return {
    ...snapshot,
    presetCss,
    customCss,
    generatedCss
  };
}

function recordAppliedThemeSnapshot({
  previousSnapshot,
  domSnapshot,
  animated,
  prevVarsRef,
  lastSyncAtRef,
  chatSkinActive
}: {
  previousSnapshot: ThemeDomSnapshot | null;
  domSnapshot: ThemeDomSnapshot;
  animated: boolean;
  prevVarsRef: { current: Record<string, string> };
  lastSyncAtRef: { current: number | null };
  chatSkinActive: boolean;
}) {
  const varsChanged = countVariableChanges(domSnapshot.cssVariables, prevVarsRef.current);
  const rewrittenLayers = resolveRewrittenLayers(previousSnapshot, domSnapshot);
  const reasons = resolveThemeSyncReasons(previousSnapshot, domSnapshot, varsChanged);
  const now = typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();

  applyThemeSnapshot(domSnapshot, prevVarsRef, chatSkinActive);
  recordThemeSync({
    varsChanged,
    rewrittenLayers,
    animated,
    reasons,
    intervalMs: lastSyncAtRef.current == null ? null : now - lastSyncAtRef.current
  });
  lastSyncAtRef.current = now;
}

export function useThemeDomEffects(theme: ThemeState, activeWorld: World, chatSkinActive: boolean) {
  const prevVarsRef = useRef<Record<string, string>>({});
  const chatSkinActiveRef = useRef(chatSkinActive);
  const appliedSnapshotRef = useRef<ThemeDomSnapshot | null>(null);
  const lastSyncAtRef = useRef<number | null>(null);
  const [transitionPhase, setTransitionPhase] = useState<ThemeTransitionPhase>(null);
  const domSnapshot = useMemo(
    () => buildThemeDomSnapshot(theme),
    [theme.activePresetId, theme.cssVariables, theme.presetCSS, theme.customCSS, theme.generatedCSS]
  );

  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    chatSkinActiveRef.current = chatSkinActive;
    document.documentElement.dataset.polarisWorld = activeWorld;
    document.body.dataset.polarisWorld = activeWorld;
    for (const layer of ['preset', 'custom', 'generated']) {
      const style = document.head.querySelector<HTMLStyleElement>(`style[data-polaris="${layer}"]`);
      if (style) style.media = chatSkinActive ? 'all' : 'not all';
    }
    if (chatSkinActive && hasCreativeBackgroundOverride(theme)) {
      document.body.dataset.polarisBackgroundOverride = 'true';
    } else {
      delete document.body.dataset.polarisBackgroundOverride;
    }
    if (chatSkinActive && theme.activePresetId) {
      document.body.dataset.polarisPreset = theme.activePresetId;
    } else {
      delete document.body.dataset.polarisPreset;
    }
    if (chatSkinActive && (theme.activePresetId === 'keke-doodle' || theme.activePresetId === 'keke-pois')) {
      document.documentElement.dataset.ct = theme.activePresetId === 'keke-pois' ? 'pois' : 'doodle';
      document.documentElement.dataset.cf = 'sticker';
    } else {
      delete document.documentElement.dataset.ct;
      delete document.documentElement.dataset.cf;
    }
    return () => {
      delete document.documentElement.dataset.ct;
      delete document.documentElement.dataset.cf;
      delete document.documentElement.dataset.polarisWorld;
      delete document.body.dataset.polarisWorld;
      delete document.body.dataset.polarisBackgroundOverride;
      delete document.body.dataset.polarisPreset;
    };
  }, [activeWorld, chatSkinActive, theme.activePresetId, theme.customCSS, theme.generatedCSS]);

  useLayoutEffect(() => {
    syncStyleTag('blank-base', buildThemeBlankBaseCss());
    syncStyleTag('protected', ''); // remove a stale tag from an older mounted build
  }, []);

  useLayoutEffect(() => {
    const previousSnapshot = appliedSnapshotRef.current;
    if (previousSnapshot?.domSignature === domSnapshot.domSignature) {
      return;
    }

    const isInitial = previousSnapshot === null;
    const shouldAnimate = shouldAnimateThemeTransition(previousSnapshot, domSnapshot);

    let cancelled = false;
    if (isInitial || !shouldAnimate) {
      recordAppliedThemeSnapshot({
        previousSnapshot,
        domSnapshot,
        animated: shouldAnimate,
        prevVarsRef,
        lastSyncAtRef,
        chatSkinActive: chatSkinActiveRef.current
      });
      appliedSnapshotRef.current = domSnapshot;
      setTransitionPhase(null);
      resolveThemeSnapshotAssets(domSnapshot).then((resolvedSnapshot) => {
        if (cancelled) return;
        if (resolvedSnapshot === domSnapshot) return;
        applyThemeSnapshot(resolvedSnapshot, prevVarsRef, chatSkinActiveRef.current);
      });
      return () => {
        cancelled = true;
      };
    }

    let exitTimeoutId: number | null = null;
    let rafId: number | null = null;
    setTransitionPhase('enter');
    resolveThemeSnapshotAssets(domSnapshot).then((resolvedSnapshot) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(() => {
        if (cancelled) return;
        recordAppliedThemeSnapshot({
          previousSnapshot,
          domSnapshot: resolvedSnapshot,
          animated: shouldAnimate,
          prevVarsRef,
          lastSyncAtRef,
          chatSkinActive: chatSkinActiveRef.current
        });
        appliedSnapshotRef.current = domSnapshot;
        setTransitionPhase('exit');
      });
      exitTimeoutId = window.setTimeout(() => {
        setTransitionPhase(null);
      }, THEME_TRANSITION_ENTER_MS + THEME_TRANSITION_EXIT_MS);
    });

    return () => {
      cancelled = true;
      if (rafId != null) cancelAnimationFrame(rafId);
      if (exitTimeoutId != null) window.clearTimeout(exitTimeoutId);
    };
  }, [domSnapshot]);

  return transitionPhase;
}
