// ==UserScript==
// @name         差旅行者
// @namespace    http://tampermonkey.net/
// @version      2.11.2612091521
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
        brand: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
        trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
        copy: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
        info: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
        magicPen: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/><path d="M5 3v4M3 5h4"/><path d="M19 13v3M17.5 14.5h3"/></svg>`,
        progress: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
        calendar: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
        clock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
        sync: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
        alert: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
        check: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`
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