// ==UserScript==
// @name         差旅行者
// @namespace    http://tampermonkey.net/
// @version      2.12.2612101533
// @description  申請差旅費，就是那麼簡單。輕輕鬆鬆，游刃有餘。
// @match        https://centerplm.taichung.gov.tw/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const formDoc = document;
    const formWin = window;
    if (!formDoc.getElementById('mform_0')) return;

    let targetDoc = document;
    let targetWin = window;
    try {
        if (window.top?.frames.topmost?.document.body) {
            targetDoc = window.top.frames.topmost.document;
            targetWin = window.top.frames.topmost;
        }
    } catch (e) {}

    if (targetWin.__travelerAbort) {
        try { targetWin.__travelerAbort.abort(); } catch (e) {}
    }
    const lifecycle = new AbortController();
    const { signal } = lifecycle;
    targetWin.__travelerAbort = lifecycle;

    targetDoc.getElementById('exp-helper-host')?.remove();

    const userKey = (() => {
        try {
            const m = targetDoc.body?.innerText.match(/線上人數[：:]\s*\d+人\s+([^\s\[]+)/);
            if (m?.[1]) return m[1].trim();
        } catch (e) {}
        return 'default';
    })();

    const QUEUE_KEY = `weBitr_traveler_queue_v2_${userKey}`;
    const POS_KEY = 'weBitr_traveler_pos_v2';

    const store = {
        get: () => {
            try {
                const raw = (targetWin.sessionStorage || window.sessionStorage).getItem(QUEUE_KEY);
                const parsed = raw ? JSON.parse(raw) : null;
                return Array.isArray(parsed) ? parsed : null;
            } catch (e) { return null; }
        },
        set: (data) => {
            try {
                (targetWin.sessionStorage || window.sessionStorage).setItem(QUEUE_KEY, JSON.stringify(data));
                return true;
            } catch (e) { return false; }
        },
        clear: () => {
            try { (targetWin.sessionStorage || window.sessionStorage).removeItem(QUEUE_KEY); } catch (e) {}
        }
    };

    const ICONS = {
        brand: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M11.25 2c.97 0 1.75.78 1.75 1.75V5h2a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H5a3 3 0 0 1-3-2.85V8a3 3 0 0 1 3-3h2V3.75C7 2.78 7.78 2 8.75 2zM17 11.23c-.53.48-1.23.77-2 .77h-4v.5a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5V12H5c-.77 0-1.47-.3-2-.77V14l.01.2A2 2 0 0 0 5 16h10a2 2 0 0 0 2-2zM5 6a2 2 0 0 0-2 2v1c0 1.1.9 2 2 2h4v-.5c0-.28.22-.5.5-.5h1c.28 0 .5.22.5.5v.5h4a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm3.75-3a.75.75 0 0 0-.75.75V5h4V3.75a.75.75 0 0 0-.75-.75z"/></svg>`,
        trash: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7 3h2a1 1 0 0 0-2 0M6 3a2 2 0 1 1 4 0h4a.5.5 0 0 1 0 1h-.56l-1.2 8.84A2.5 2.5 0 0 1 9.74 15h-3.5a2.5 2.5 0 0 1-2.48-2.16L2.57 4H2a.5.5 0 0 1 0-1zm1 3.5a.5.5 0 0 0-1 0v5a.5.5 0 0 0 1 0zM9.5 6c.28 0 .5.22.5.5v5a.5.5 0 0 1-1 0v-5c0-.28.22-.5.5-.5m-4.74 6.7c.1.75.74 1.3 1.49 1.3h3.5a1.5 1.5 0 0 0 1.5-1.3L12.42 4H3.57z"/></svg>`,
        copy: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 6H4a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1h1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7c0-1.1.9-2 2-2h1zm7-4a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4c0-1.1.9-2 2-2zM8 3a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1z"/></svg>`,
        info: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8.5 7.5a.5.5 0 1 0-1 0v3a.5.5 0 0 0 1 0zm.25-2a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1M2 8a6 6 0 1 1 12 0A6 6 0 0 1 2 8"/></svg>`,
        magicPen: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="m4.88.28.35 1.07a2.2 2.2 0 0 0 1.4 1.4l1.07.35h.02a.42.42 0 0 1 0 .8l-1.07.35a2.2 2.2 0 0 0-1.4 1.4L4.9 6.72a.42.42 0 0 1-.8 0l-.35-1.07a2.2 2.2 0 0 0-1.4-1.4L1.28 3.9a.42.42 0 0 1 0-.8l1.07-.35a2.2 2.2 0 0 0 1.38-1.4L4.08.28a.42.42 0 0 1 .8 0m4.9 7.93-.76-.25a1.6 1.6 0 0 1-1-1l-.25-.76a.3.3 0 0 0-.57 0l-.25.77a1.6 1.6 0 0 1-.98 1l-.77.24a.3.3 0 0 0 0 .57l.77.25a1.6 1.6 0 0 1 1 1l.24.77a.3.3 0 0 0 .58 0l.24-.77a1.6 1.6 0 0 1 1-1l.77-.24a.3.3 0 0 0 0-.57zm-3.76 2.14.2.63-1.97 1.97q-.3.3-.38.7l-.71 3.2 3.16-.71q.43-.1.74-.41l9.36-9.36a1.97 1.97 0 0 0-2.8-2.79L9.98 7.24l-.64-.2a1 1 0 0 1-.23-.15L9 6.8l3.91-3.92a2.97 2.97 0 0 1 4.2 4.2l-.66.68.33.34a2 2 0 0 1 0 2.82l-.94.94a.5.5 0 0 1-.7-.7l.94-.94a1 1 0 0 0 0-1.42l-.34-.33-7.98 7.98q-.52.52-1.24.67L2.61 18a.5.5 0 0 1-.6-.6l.88-3.95q.16-.69.66-1.2l2.2-2.2a.6.6 0 0 1 .27.3"/></svg>`,
        progress: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M6 3a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3zM4 6c0-1.1.9-2 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm9.85 1.85a.5.5 0 0 0-.7-.7L8.5 11.79l-1.65-1.64a.5.5 0 0 0-.7.7l2 2c.2.2.5.2.7 0z"/></svg>`,
        calendar: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5.25 9a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5M6 10.75a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0M8 9a.75.75 0 1 0 0-1.5A.75.75 0 0 0 8 9m.75 1.75a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0m2-1.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5M14 4.5A2.5 2.5 0 0 0 11.5 2h-7A2.5 2.5 0 0 0 2 4.5v7A2.5 2.5 0 0 0 4.5 14h7a2.5 2.5 0 0 0 2.5-2.5zM3 6h10v5.5c0 .83-.67 1.5-1.5 1.5h-7A1.5 1.5 0 0 1 3 11.5zm1.5-3h7c.83 0 1.5.67 1.5 1.5V5H3v-.5C3 3.67 3.67 3 4.5 3"/></svg>`,
        clock: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 2.65C2.98 1.68 3.8 1 4.68 1h6.64c.88 0 1.7.68 1.68 1.65a5 5 0 0 1-.57 2.4 5 5 0 0 1-1.14 1.38l-.4.34-.15.11q-.25.2-.42.38a1 1 0 0 0 0 1.48 4 4 0 0 0 .57.5l.4.33c.4.34.81.76 1.14 1.38s.54 1.39.57 2.4c.02.97-.8 1.65-1.68 1.65H4.68c-.88 0-1.7-.68-1.68-1.65q.06-1.5.57-2.4c.33-.62.75-1.04 1.14-1.38l.4-.33.15-.12q.25-.2.42-.38a1 1 0 0 0 0-1.48 4 4 0 0 0-.57-.5l-.4-.33c-.4-.34-.82-.76-1.14-1.38A5 5 0 0 1 3 2.65M4.68 2c-.4 0-.69.3-.68.62.02.88.2 1.5.45 1.96s.57.8.91 1.1l.37.3.16.13q.27.21.52.47a2 2 0 0 1 0 2.84q-.24.26-.52.47l-.16.13-.37.3c-.34.3-.66.63-.9 1.1A4.3 4.3 0 0 0 4 13.38c0 .32.27.62.68.62h6.64c.4 0 .68-.3.68-.62-.03-.88-.21-1.5-.46-1.96-.24-.47-.56-.8-.9-1.1l-.37-.3-.17-.13q-.26-.21-.51-.47a2 2 0 0 1 0-2.84 5 5 0 0 1 .68-.6l.37-.3c.34-.3.66-.64.9-1.1.25-.46.44-1.08.46-1.96 0-.32-.28-.62-.68-.62z"/></svg>`,
        sync: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.15.65c.2-.2.5-.2.7 0l1.5 1.5c.2.2.2.5 0 .7l-1.5 1.5a.5.5 0 1 1-.7-.7L7.79 3a5 5 0 0 0-2.94 8.88.5.5 0 1 1-.63.78A5.99 5.99 0 0 1 7.8 2l-.65-.65a.5.5 0 0 1 0-.7m3.92 2.76a.5.5 0 0 1 .7-.07A5.99 5.99 0 0 1 8.2 14l.65.65a.5.5 0 0 1-.7.7l-1.5-1.5a.5.5 0 0 1 0-.7l1.5-1.5a.5.5 0 0 1 .7.7l-.64.65a5 5 0 0 0 2.94-8.88.5.5 0 0 1-.08-.7"/></svg>`,
        alert: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1m0 1a6 6 0 1 0 0 12A6 6 0 0 0 8 2m0 8a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m0-5.5a.5.5 0 0 1 .5.41V8.5a.5.5 0 0 1-1 .09V5c0-.28.22-.5.5-.5"/></svg>`,
        check: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M2 8a6 6 0 1 1 12 0A6 6 0 0 1 2 8m6-7a7 7 0 1 0 0 14A7 7 0 0 0 8 1m2.85 5.85a.5.5 0 0 0-.7-.7l-2.9 2.9-1.4-1.4a.5.5 0 1 0-.7.7L6.9 10.1c.2.2.5.2.7 0z"/></svg>`
    };

    const host = targetDoc.createElement('div');
    host.id = 'exp-helper-host';
    Object.assign(host.style, {
        all: 'initial', position: 'fixed', top: '16px', right: '20px', zIndex: '2147483647', display: 'block'
    });
    targetDoc.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
        <style>
            :host {
                --brand: #0f6cbd;
                --brand-hover: #115ea3;
                --brand-press: #0c5394;
                --brand-tint: #eff6fc;
                --brand-badge: #e6f2ff;
                --ok: #107c10;
                --ok-bg: #ecfdf5;
                --warn: #b45309;
                --warn-bg: #fefce8;
                --err: #c50f1f;
                --err-bg: #fef2f2;
                --bg: #ffffff;
                --bg-sub: #fafafa;
                --bg-muted: #f5f5f5;
                --bg-hover: #f0f0f0;
                --border: #e5e5e5;
                --border-strong: #d6d6d6;
                --text: #242424;
                --text-2: #616161;
                --text-3: #757575;
                --text-dis: #a6a6a6;
                all: initial;
                font-family: "Segoe UI Variable", "Segoe UI", "Microsoft JhengHei", sans-serif;
                color: var(--text);
                text-align: left;
            }
            *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; font-family: inherit; }
            svg { position: static !important; display: block; flex-shrink: 0; }
            button:focus-visible, textarea:focus-visible, [tabindex]:focus-visible { outline: 2px solid var(--brand) !important; outline-offset: 2px; }
            .panel { width: 336px; max-height: calc(100vh - 24px); display: flex; flex-direction: column; background: var(--bg); border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,.12), 0 0 1px rgba(0,0,0,.14); border: 1px solid var(--border); overflow: hidden; }
            .drag-bar { width: 100%; height: 18px; flex-shrink: 0; background: var(--bg-sub); border-bottom: 1px solid var(--bg-hover); cursor: grab; touch-action: none; display: flex; align-items: center; justify-content: center; user-select: none; }
            .drag-bar:hover { background: var(--bg-hover); }
            .drag-bar:active { cursor: grabbing; background: var(--border); }
            .drag-handle { width: 32px; height: 4px; background: #c2c2c2; border-radius: 999px; }
            .header { display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; padding: 10px 12px; border-bottom: 1px solid var(--bg-hover); }
            .brand { display: flex; align-items: center; gap: 8px; }
            .brand-icon { display: flex; align-items: center; justify-content: center; width: 26px; height: 26px; background: var(--brand-tint); color: var(--brand); border-radius: 6px; }
            .brand-title { font-size: 11.5pt; font-weight: 600; letter-spacing: .2px; }
            .btn-clear { display: inline-flex; align-items: center; gap: 4px; background: var(--bg); color: var(--text-2); border: 1px solid var(--border-strong); border-radius: 4px; padding: 4px 10px; font-size: 10pt; font-weight: 500; cursor: pointer; }
            .btn-clear:hover { background: var(--bg-muted); color: var(--text); }
            .body { padding: 12px 12px 8px; display: flex; flex-direction: column; gap: 11px; overflow-y: auto; }
            .body::-webkit-scrollbar, .queue-list::-webkit-scrollbar { width: 5px; }
            .body::-webkit-scrollbar-thumb, .queue-list::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 999px; }
            .section { display: flex; flex-direction: column; gap: 6px; padding-bottom: 11px; border-bottom: 1px solid var(--bg-hover); }
            .section-last { display: flex; flex-direction: column; gap: 6px; }
            .step-header { display: flex; align-items: center; gap: 8px; }
            .step-badge { display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; background: var(--brand-badge); color: var(--brand); border-radius: 6px; font-size: 10.5pt; font-weight: 600; flex-shrink: 0; }
            .step-title { font-size: 11.5pt; font-weight: 600; }
            .desc { color: var(--text-2); font-size: 10pt; line-height: 1.4; }
            .info-row { display: flex; align-items: flex-start; gap: 6px; color: var(--text-2); font-size: 9.5pt; line-height: 1.4; }
            .info-row svg { margin-top: 2px; color: var(--text-3); }
            .btn-export { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; background: var(--bg); color: var(--text); border: 1px solid var(--border-strong); border-radius: 4px; padding: 7px 12px; font-size: 11pt; font-weight: 600; cursor: pointer; }
            .btn-export:hover { background: var(--brand-tint); border-color: var(--brand); color: var(--brand); }
            .paste-box { width: 100%; background: var(--bg-sub); color: var(--text); border: 1px solid var(--border-strong); border-bottom: 1.5px solid var(--text-2); border-radius: 4px; padding: 7px 10px; font-size: 11pt; line-height: 1.4; resize: vertical; }
            .paste-box:focus { outline: none; border-color: var(--brand); border-bottom: 2px solid var(--brand); background: var(--bg); }
            .paste-hint { color: var(--text-3); font-size: 9.5pt; line-height: 1.4; white-space: pre-line; }
            .btn-fill { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; background: var(--bg-hover); color: var(--text-dis); border: 1px solid var(--border); border-radius: 4px; padding: 8px 12px; font-size: 11pt; font-weight: 600; cursor: not-allowed; }
            .btn-fill:not(:disabled) { background: var(--brand); color: #fff; border-color: var(--brand); cursor: pointer; }
            .btn-fill:hover:not(:disabled) { background: var(--brand-hover); border-color: var(--brand-hover); }
            .btn-fill:active:not(:disabled) { background: var(--brand-press); }
            button:active:not(:disabled) { transform: scale(.985); }
            .progress-card { display: none; flex-direction: column; gap: 6px; background: var(--bg); border: 1px solid var(--border); border-radius: 8px; padding: 10px; box-shadow: 0 1px 2px rgba(0,0,0,.04); }
            .progress-top, .status-row { display: flex; align-items: center; justify-content: space-between; }
            .progress-title { display: flex; align-items: center; gap: 6px; font-size: 11pt; font-weight: 600; }
            .progress-count { font-size: 10.5pt; font-weight: 600; color: var(--text-2); }
            .bar-track { width: 100%; height: 6px; background: var(--bg-hover); border-radius: 999px; overflow: hidden; }
            .bar-fill { width: 0%; height: 100%; background: var(--ok); border-radius: 999px; transition: width .22s ease; }
            .status-row { font-size: 9.5pt; color: var(--text-2); }
            .list-header { display: flex; justify-content: space-between; font-size: 9pt; color: var(--text-3); padding: 4px 4px 2px; border-top: 1px solid var(--bg-hover); margin-top: 2px; }
            .queue-list { display: flex; flex-direction: column; gap: 4px; max-height: 165px; overflow-y: auto; padding-right: 2px; }
            .item-card { display: flex; align-items: center; justify-content: space-between; padding: 6px 8px; border-radius: 4px; background: var(--bg); border: 1px solid var(--bg-hover); gap: 8px; }
            .item-card.done { background: var(--bg-sub); }
            .item-left { display: flex; align-items: center; gap: 8px; min-width: 0; color: var(--brand); }
            .item-card.done .item-left, .item-card.done .item-date { color: var(--text-3); }
            .item-date { font-size: 10.5pt; font-weight: 600; }
            .pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; font-size: 9pt; font-weight: 600; flex-shrink: 0; }
            .pill-pending { background: var(--bg-muted); color: #424242; }
            .pill-submitting { background: var(--warn-bg); color: var(--warn); }
            .pill-unmatched { background: var(--err-bg); color: var(--err); }
            .pill-done { background: var(--ok-bg); color: var(--ok); }
            .made-with { text-align: center; font-size: 8.5pt; color: var(--text-dis); padding: 2px 0 6px; flex-shrink: 0; user-select: none; }
            .tip { position: fixed; background: var(--text); color: #fff; font-size: 9.5pt; padding: 5px 10px; border-radius: 6px; box-shadow: 0 4px 12px rgba(0,0,0,.2); pointer-events: none; white-space: nowrap; z-index: 2147483647; opacity: 0; transition: opacity .12s ease; }
            .tip.visible { opacity: 1; }
        </style>
        <div class="panel" id="panel-box" role="region" aria-label="差旅行者填報助手">
            <div class="drag-bar" id="exp-drag-bar" role="separator" aria-label="拖曳調整視窗位置" tabindex="0" data-tip="按住拖曳以調整視窗位置"><div class="drag-handle"></div></div>
            <div class="header">
                <div class="brand"><div class="brand-icon">${ICONS.brand}</div><span class="brand-title">差旅行者</span></div>
                <button class="btn-clear" id="btn-clear-queue" type="button" data-tip="僅清除暫存佇列，不影響已填入網頁的欄位">${ICONS.trash}<span>清除佇列</span></button>
            </div>
            <div class="body">
                <div class="section">
                    <div class="step-header"><span class="step-badge" aria-hidden="true">1</span><span class="step-title">匯出線上差旅費系統資料</span></div>
                    <button class="btn-export" id="btn-export-excel" type="button">${ICONS.copy}<span>複製日期與起迄地點至 Excel</span></button>
                    <div class="info-row">${ICONS.info}<span>若超出範本列數，請先插入空白列，並點選 A4 直接貼上（已自動帶入計算公式）。</span></div>
                </div>
                <div class="section">
                    <div class="step-header"><span class="step-badge" aria-hidden="true">2</span><label class="step-title" for="exp-paste-box" style="cursor:pointer;">貼上 Excel 資料</label></div>
                    <div class="desc">填好 Excel 後，選取 A～J 欄並複製，然後在此貼上。</div>
                    <textarea class="paste-box" id="exp-paste-box" rows="3" placeholder="將 Excel 資料貼上於此…"></textarea>
                    <div class="paste-hint" id="exp-paste-hint" aria-live="polite">尚未貼上資料</div>
                </div>
                <div class="section-last">
                    <div class="step-header"><span class="step-badge" aria-hidden="true">3</span><span class="step-title">解析並回填</span></div>
                    <div class="desc">支援頁面重新整理後自動續填。</div>
                    <button class="btn-fill" id="btn-fill-form" type="button" disabled>${ICONS.magicPen}<span>填報系統的魔法</span></button>
                    <div class="info-row">${ICONS.info}<span>帶入資料後請逐筆選擇預算科目並寫入。</span></div>
                </div>
                <div class="progress-card" id="exp-progress-card">
                    <div class="progress-top">
                        <div class="progress-title">${ICONS.progress}<span>填報進度</span></div>
                        <span class="progress-count" id="exp-progress-count" aria-live="polite">0 / 0 筆</span>
                    </div>
                    <div class="bar-track" role="progressbar" id="exp-progressbar-role" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="差旅費寫入進度"><div class="bar-fill" id="exp-progress-bar"></div></div>
                    <div class="status-row"><span id="exp-status" aria-live="polite">等待解析資料</span><span id="exp-progress-pct" style="font-weight:600;">0%</span></div>
                    <div class="list-header"><span>差旅資料</span><span>處理狀態</span></div>
                    <div class="queue-list" id="exp-queue-list"></div>
                </div>
            </div>
            <div class="made-with">made with Gemini 4 Hydrogen</div>
        </div>
        <div class="tip" id="fluent-tooltip" role="tooltip"></div>
    `;

    const clampPos = (l = null, t = null) => {
        const rect = host.getBoundingClientRect();
        const maxL = Math.max(8, targetWin.innerWidth - (rect.width || 336) - 8);
        const maxT = Math.max(8, targetWin.innerHeight - (rect.height || 400) - 8);
        host.style.right = 'auto';
        host.style.left = `${Math.max(8, Math.min(l ?? rect.left, maxL))}px`;
        host.style.top = `${Math.max(8, Math.min(t ?? rect.top, maxT))}px`;
    };

    try {
        const saved = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
        if (saved && !isNaN(parseFloat(saved.left)) && !isNaN(parseFloat(saved.top))) {
            clampPos(parseFloat(saved.left), parseFloat(saved.top));
        }
    } catch (e) {}

    targetWin.addEventListener('resize', () => clampPos(), { signal });
    formWin.addEventListener('pagehide', () => { lifecycle.abort(); host.remove(); }, { signal });

    // Tooltip 與 Pointer Events 拖曳
    const tipEl = shadow.getElementById('fluent-tooltip');
    shadow.querySelectorAll('[data-tip]').forEach(el => {
        el.addEventListener('mouseenter', () => {
            tipEl.textContent = el.dataset.tip;
            tipEl.classList.add('visible');
            const r = el.getBoundingClientRect(), tr = tipEl.getBoundingClientRect();
            const top = r.top - tr.height - 6 < 8 ? r.bottom + 6 : r.top - tr.height - 6;
            tipEl.style.left = `${Math.max(8, Math.min(r.left + (r.width - tr.width) / 2, targetWin.innerWidth - tr.width - 8))}px`;
            tipEl.style.top = `${top}px`;
        });
        el.addEventListener('mouseleave', () => tipEl.classList.remove('visible'));
        el.addEventListener('pointerdown', () => tipEl.classList.remove('visible'));
    });

    const dragBar = shadow.getElementById('exp-drag-bar');
    let dragState = null;
    dragBar.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        dragBar.setPointerCapture(e.pointerId);
        const r = host.getBoundingClientRect();
        dragState = { dx: e.clientX - r.left, dy: e.clientY - r.top };
        e.preventDefault();
    });
    dragBar.addEventListener('pointermove', (e) => { if (dragState) clampPos(e.clientX - dragState.dx, e.clientY - dragState.dy); });
    const stopDrag = (e) => {
        if (!dragState) return;
        dragState = null;
        try { dragBar.releasePointerCapture(e.pointerId); } catch (err) {}
        try { localStorage.setItem(POS_KEY, JSON.stringify({ top: host.style.top, left: host.style.left })); } catch (err) {}
    };
    dragBar.addEventListener('pointerup', stopDrag);
    dragBar.addEventListener('pointercancel', stopDrag);

    const pasteBox = shadow.getElementById('exp-paste-box');
    const pasteHint = shadow.getElementById('exp-paste-hint');
    const fillBtn = shadow.getElementById('btn-fill-form');

    const setHint = (text, color = 'var(--text-3)') => {
        pasteHint.textContent = text;
        pasteHint.style.color = color;
    };

    const syncPasteState = () => {
        const lines = pasteBox.value.split(/\r?\n/).filter(l => l.trim());
        fillBtn.disabled = lines.length === 0;
        lines.length === 0
            ? setHint('尚未貼上資料')
            : setHint(`已偵測到 ${lines.length} 列資料，請點擊下方按鈕解析`, 'var(--brand)');
    };
    pasteBox.addEventListener('input', syncPasteState);

    async function copyVerified(text) {
        const ta = targetDoc.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        targetDoc.body.appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = targetDoc.execCommand('copy'); } catch (e) {}
        ta.remove();
        if (ok) return true;
        try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
    }

    function normalizeRocDate(str) {
        const m = String(str ?? '').trim().match(/^(\d{2,4})[-/](\d{1,2})[-/](\d{1,2})$/);
        if (!m) return null;
        const yRaw = parseInt(m[1], 10);
        const adY = m[1].length === 4 ? yRaw : yRaw + 1911;
        const mo = parseInt(m[2], 10), d = parseInt(m[3], 10);
        const dt = new Date(adY, mo - 1, d);
        if (adY < 1912 || adY > 2100 || dt.getFullYear() !== adY || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
        return `${adY - 1911}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    function parseAndValidateTsv(rawText) {
        const records = [], errors = [];
        // shortcut: 假設單一 Excel 儲存格內不含強制換行；若業務情境有跨行地點需改回狀態機解析
        rawText.split(/\r?\n/).forEach((line, idx) => {
            if (!line.trim()) return;
            const cols = line.split('\t').map(c => c.replace(/^"(.*)"$/, '$1').trim());
            const rowNum = idx + 1;

            const c1 = normalizeRocDate(cols[1]), c0 = normalizeRocDate(cols[0]);
            const rocDate = c1 || c0;
            const offset = c1 ? 0 : -1;

            if (!rocDate) {
                if (/^(序號|日期|總計)$/.test(cols[0]) || /^日期$/.test(cols[1] || '')) return;
                errors.push(`第 ${rowNum} 列：日期無效或不存在（"${cols[1] || cols[0] || ''}"）`);
                return;
            }
            if (cols.length < 10 + offset) {
                errors.push(`第 ${rowNum} 列（${rocDate}）：欄位不足（需包含至 J 欄雜費）`);
                return;
            }

            const vehicle = cols[3 + offset] || '';
            const carpool = cols[4 + offset] || '';
            const kmRaw = cols[6 + offset] || '';
            if (!['機車', '汽車'].includes(vehicle)) {
                errors.push(`第 ${rowNum} 列（${rocDate}）：交通工具須為「機車」或「汽車」`);
                return;
            }
            if (carpool && !['是', '否'].includes(carpool)) {
                errors.push(`第 ${rowNum} 列（${rocDate}）：是否共乘須為「是」或「否」`);
                return;
            }
            const kmNum = Number(kmRaw.replace(/,/g, ''));
            if (!kmRaw || isNaN(kmNum) || kmNum <= 0) {
                errors.push(`第 ${rowNum} 列（${rocDate}）：里程數無效或未大於 0`);
                return;
            }

            const parseAmt = (v, name) => {
                if (!v) return { err: `${name}不可為空白` };
                const n = Number(v.replace(/^\$|,/g, ''));
                if (!/^-?\d+(\.\d+)?$/.test(v.replace(/^\$|,/g, ''))) return { err: `${name}非有效數字` };
                if (n < 0) return { err: `${name}不可為負數` };
                return { val: Math.round(n) };
            };

            const tFee = parseAmt(cols[8 + offset], '交通費');
            const iFee = parseAmt(cols[9 + offset], '雜費');
            if (tFee.err || iFee.err) {
                errors.push(`第 ${rowNum} 列（${rocDate}）：${tFee.err || iFee.err}`);
                return;
            }

            records.push({
                rocDate,
                basePlace: (cols[2 + offset] || '').replace(/[\(（][^\)）]*公里[^\)）]*[\)）]$/, '').trim(),
                vehicle,
                isCarpool: carpool === '是',
                kmRaw: String(kmNum),
                trafficFee: tFee.val,
                incidentalFee: iFee.val,
                matchedStime: null,
                status: 'unmatched'
            });
        });
        return { records, errors };
    }

    function getServerConfirmedSlots() {
        const set = new Set();
        formDoc.querySelectorAll('#nform input[id^="bgtsn_"]').forEach(el => {
            const tIdx = el.id.split('_')[1];
            formDoc.querySelectorAll(`.paydate_${tIdx}`).forEach(td => {
                const d = td.querySelector('.paydateSpan')?.textContent?.trim();
                const s = td.querySelector(`.stime_${tIdx}`)?.value?.trim() || '';
                if (d) { set.add(`${d}|${s}`); set.add(`${d}|ANY`); }
            });
        });
        return set;
    }

    // 攔截原生 submit()：送出時標記為 submitting，重整比對 #nform 後才升為 confirmed
    const formProto = formWin.HTMLFormElement?.prototype;
    if (formProto && !formProto._travelerHooked) {
        formProto._travelerHooked = true;
        const origSubmit = formProto.submit;
        formProto.submit = function () {
            try {
                if (this?.id?.startsWith('mform_')) {
                    const idx = this.id.split('_')[1];
                    const paydate = formDoc.getElementById(`paydate_${idx}`)?.value?.trim();
                    const stime = formDoc.getElementById(`stime_${idx}`)?.value?.trim() || '';
                    const records = store.get();
                    const rec = records?.find(r => ['filled', 'submitting'].includes(r.status) && r.rocDate === paydate && r.matchedStime === stime)
                             || records?.find(r => ['filled', 'submitting'].includes(r.status) && r.rocDate === paydate);
                    if (rec) {
                        rec.status = 'submitting';
                        rec.matchedStime = stime;
                        store.set(records);
                        renderProgress(records);
                    }
                }
            } catch (e) {}
            return origSubmit.apply(this, arguments);
        };
    }

    function renderProgress(records) {
        const card = shadow.getElementById('exp-progress-card');
        if (!records?.length) { card.style.display = 'none'; return; }

        card.style.display = 'flex';
        const listEl = shadow.getElementById('exp-queue-list');
        listEl.innerHTML = '';

        const counts = { confirmed: 0, filled: 0, submitting: 0, unmatched: 0 };
        const badgeMap = {
            confirmed: ['pill-done', ICONS.check, '已寫入系統'],
            submitting: ['pill-submitting', ICONS.sync, '送出待確認'],
            filled: ['pill-pending', ICONS.clock, '已回填待寫入']
        };

        records.forEach(rec => {
            counts[rec.status] = (counts[rec.status] || 0) + 1;
            const [cls, icon, label] = badgeMap[rec.status] || ['pill-unmatched', ICONS.alert, rec.conflictMsg || '未配對表單'];
            const item = targetDoc.createElement('div');
            item.className = rec.status === 'confirmed' ? 'item-card done' : 'item-card';
            item.innerHTML = `<div class="item-left">${ICONS.calendar}<span class="item-date"></span></div><div class="pill ${cls}">${icon}<span></span></div>`;
            item.querySelector('.item-date').textContent = rec.rocDate.replace(/-/g, '/');
            item.querySelector('.pill span').textContent = label;
            listEl.appendChild(item);
        });

        const total = records.length;
        const pct = Math.round((counts.confirmed / total) * 100);
        shadow.getElementById('exp-progress-count').textContent = `${counts.confirmed} / ${total} 筆`;
        shadow.getElementById('exp-progress-bar').style.width = `${pct}%`;
        shadow.getElementById('exp-progressbar-role').setAttribute('aria-valuenow', String(pct));
        shadow.getElementById('exp-progress-pct').textContent = `${pct}%`;

        const statusEl = shadow.getElementById('exp-status');
        if (counts.confirmed === total) {
            statusEl.textContent = `全部 ${counts.confirmed} 筆已確認寫入（刪除明細重整可自動續填）`;
            statusEl.style.color = 'var(--ok)';
            statusEl.style.fontWeight = '600';
        } else {
            const parts = [
                counts.filled && `待寫入 ${counts.filled} 筆`,
                counts.submitting && `待確認 ${counts.submitting} 筆`,
                counts.unmatched && `未配對 ${counts.unmatched} 筆`
            ].filter(Boolean);
            statusEl.textContent = parts.join('、') || '等待寫入表單';
            statusEl.style.color = counts.unmatched ? 'var(--err)' : 'var(--text-2)';
            statusEl.style.fontWeight = '400';
        }
    }

    function applyQueueToPage(records, isAutoResume = false) {
        if (!records?.length) { shadow.getElementById('exp-progress-card').style.display = 'none'; return; }

        const serverConfirmed = getServerConfirmedSlots();
        const slots = [...formDoc.querySelectorAll('form[id^="mform_"]')].map(form => {
            const idx = form.id.split('_')[1];
            const rawPlace = formDoc.getElementById(`aoupplace_${idx}`)?.value?.trim() || '';
            return {
                idx,
                paydate: formDoc.getElementById(`paydate_${idx}`)?.value?.trim() || '',
                stime: formDoc.getElementById(`stime_${idx}`)?.value?.trim() || '',
                cleanPlace: rawPlace.replace(/[\(（][^\)）]*公里[^\)）]*[\)）]$/, '').trim(),
                assigned: false
            };
        }).filter(s => s.paydate);

        // 雙向同步：核對 #nform 是否存在（支援寫入確認與刪除明細後自動降級續填）
        records.forEach(rec => {
            const exists = serverConfirmed.has(`${rec.rocDate}|${rec.matchedStime || ''}`) || (isAutoResume && serverConfirmed.has(`${rec.rocDate}|ANY`));
            if (rec.status === 'submitting' && exists) rec.status = 'confirmed';
            else if (rec.status === 'confirmed' && isAutoResume && !exists) rec.status = 'filled';
        });

        records.forEach(rec => {
            if (rec.status === 'confirmed' && rec.matchedStime) {
                const slot = slots.find(s => !s.assigned && s.paydate === rec.rocDate && s.stime === rec.matchedStime);
                if (slot) slot.assigned = true;
            }
        });

        records.forEach(rec => {
            if (rec.status === 'confirmed') return;
            rec.conflictMsg = null;
            const sameDate = slots.filter(s => !s.assigned && s.paydate === rec.rocDate);
            if (!sameDate.length) {
                if (rec.status !== 'submitting') rec.status = 'unmatched';
                return;
            }

            let chosen = rec.matchedStime ? sameDate.find(s => s.stime === rec.matchedStime) : null;
            if (!chosen && rec.basePlace) {
                const byPlace = sameDate.filter(s => s.cleanPlace === rec.basePlace);
                if (byPlace.length === 1) chosen = byPlace[0];
                else if (byPlace.length > 1) { rec.status = 'unmatched'; rec.conflictMsg = '配對衝突(同日同地點)'; return; }
            }
            if (!chosen) {
                if (sameDate.length === 1) chosen = sameDate[0];
                else { rec.status = 'unmatched'; rec.conflictMsg = '配對衝突(同日多筆)'; return; }
            }

            chosen.assigned = true;
            rec.matchedStime = chosen.stime;
            if (rec.status !== 'submitting') rec.status = 'filled';

            const setVal = (id, v) => {
                const el = formDoc.getElementById(id);
                if (el) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }
            };
            const basePlace = chosen.cleanPlace || rec.basePlace;
            const suffix = (rec.vehicle === '汽車' && rec.isCarpool)
                ? `(汽車${rec.kmRaw}公里，共乘單程超過5公里以上)`
                : `(${rec.vehicle}${rec.kmRaw}公里)`;

            setVal(`aoupplace_${chosen.idx}`, `${basePlace}${suffix}`);
            setVal(`boat_${chosen.idx}`, rec.isCarpool ? '0' : String(rec.trafficFee));
            setVal(`incidental_${chosen.idx}`, String(rec.incidentalFee));

            const tbl = formDoc.getElementById(`mform_${chosen.idx}`)?.querySelector('table');
            if (tbl) tbl.style.outline = '2px solid #0f6cbd';
        });

        slots.forEach(s => {
            if (!s.assigned) {
                const tbl = formDoc.getElementById(`mform_${s.idx}`)?.querySelector('table');
                if (tbl) tbl.style.outline = 'none';
            }
        });

        if (!store.set(records)) setHint('警告：瀏覽器儲存空間受限，重整後可能無法自動續填。', 'var(--err)');
        renderProgress(records);
    }

    // 步驟 1：匯出日期、區域與動態 Excel 公式
    const exportBtn = shadow.getElementById('btn-export-excel');
    const defaultExportHtml = `${ICONS.copy}<span>複製日期與起迄地點至 Excel</span>`;
    let exportTimer = null;

    exportBtn.addEventListener('click', async () => {
        const forms = formDoc.querySelectorAll('form[id^="mform_"]');
        if (!forms.length) return setHint('目前頁面找不到任何公差表單', 'var(--err)');

        const rows = [...forms].map((form, idx) => {
            const r = 4 + idx;
            const idxNum = form.id.split('_')[1];
            const paydate = formDoc.getElementById(`paydate_${idxNum}`)?.value || '';
            const placeRaw = formDoc.getElementById(`aoupplace_${idxNum}`)?.value || '';
            const cleanPlace = placeRaw.replace(/[\(（][^\)）]*公里[^\)）]*[\)）]$/, '').trim();
            const safePlace = /^[=+\-@\t\r]/.test(cleanPlace) ? `'${cleanPlace}` : cleanPlace;

            const m = paydate.trim().match(/^(\d{2,3})[-/](\d{1,2})[-/](\d{1,2})$/);
            const adDate = m ? `${parseInt(m[1], 10) + 1911}/${m[2].padStart(2, '0')}/${m[3].padStart(2, '0')}` : paydate;

            const st = form.querySelector('input[id^="stime"]')?.value || '';
            const et = form.querySelector('input[id^="etime"]')?.value || '';
            const mins = (st.length === 4 && et.length === 4)
                ? (parseInt(et.slice(0, 2), 10) * 60 + parseInt(et.slice(2), 10)) - (parseInt(st.slice(0, 2), 10) * 60 + parseInt(st.slice(2), 10))
                : 0;
            const incidental = mins >= 360 ? 200 : 100;

            return [idx + 1, adDate, safePlace, '機車', '否', '', '', `=IF(D${r}="汽車",3,2)`, `=IF(E${r}="是", 0, ROUND(G${r}*H${r}, 0))`, incidental, `=IF(I${r}=0, 0, ROUND(G${r}*H${r},0)) + J${r}`].join('\t');
        });

        const ok = await copyVerified(rows.join('\n'));
        clearTimeout(exportTimer);
        exportBtn.innerHTML = ok
            ? `${ICONS.check}<span>已複製 ${rows.length} 筆（含公式）至剪貼簿！</span>`
            : `${ICONS.alert}<span>複製失敗，請檢查瀏覽器剪貼簿權限</span>`;
        exportBtn.style.borderColor = ok ? 'var(--ok)' : 'var(--err)';
        exportBtn.style.color = ok ? 'var(--ok)' : 'var(--err)';

        exportTimer = setTimeout(() => {
            exportBtn.innerHTML = defaultExportHtml;
            exportBtn.style.borderColor = 'var(--border-strong)';
            exportBtn.style.color = 'var(--text)';
        }, 2200);
    });

    // 步驟 3：解析並回填
    fillBtn.addEventListener('click', () => {
        if (!pasteBox.value.trim()) return;
        const { records, errors } = parseAndValidateTsv(pasteBox.value);
        if (errors.length) {
            const extra = errors.length > 3 ? `\n…另有 ${errors.length - 3} 筆錯誤，請修正後再試。` : '';
            return setHint(`解析失敗（未執行回填）：\n${errors.slice(0, 3).join('\n')}${extra}`, 'var(--err)');
        }
        if (!records.length) return setHint('未偵測到任何有效的差旅資料列，請確認複製範圍。', 'var(--err)');

        const saved = store.set(records);
        pasteBox.value = '';
        syncPasteState();
        if (!saved) setHint('已回填表單，但瀏覽器儲存空間受限，重整後可能無法自動續填。', 'var(--err)');
        applyQueueToPage(records, false);
    });

    // 清除佇列
    shadow.getElementById('btn-clear-queue').addEventListener('click', () => {
        store.clear();
        pasteBox.value = '';
        syncPasteState();
        shadow.getElementById('exp-progress-card').style.display = 'none';
        formDoc.querySelectorAll('form[id^="mform_"] table').forEach(t => { t.style.outline = 'none'; });
        setHint('已清除暫存佇列（已填入網頁表單的欄位不受影響）', 'var(--ok)');
    });

    const savedRecords = store.get();
    if (savedRecords?.length) applyQueueToPage(savedRecords, true);
})();
