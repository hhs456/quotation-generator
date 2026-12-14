/*
 * 估價單產生器 — 建議清單同步、事件綁定、啟動流程
 * Copyright (C) 2026 Hanson
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this program.  If not, see
 * <http://www.gnu.org/licenses/>.
 */
'use strict';

/* ==========================================================================
   app.js — 建議清單同步、事件綁定、啟動流程
   載入順序第 10 棒（最後）：依賴前面所有檔。
   ========================================================================== */

let autocompleteSequence = 0;
let activeAutocompleteCloser = null;

function bindAutocomplete(input) {
    if (!input || input.dataset.autocompleteBound === 'true') return;
    let sourceId = input.dataset.autocompleteSource || input.getAttribute('list');
    let source = document.getElementById(sourceId);
    if (!sourceId || !source) return;

    let wrapper = document.createElement('div');
    wrapper.className = 'autocomplete-field';
    if (input.classList.contains('item-name')) wrapper.classList.add('product-autocomplete');
    if (input.style.flex) wrapper.style.flex = input.style.flex;
    if (input.style.width) wrapper.style.width = input.style.width;
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    let toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'autocomplete-toggle';
    toggle.textContent = '▾';
    let itemLabel = sourceId === 'clientList' ? '買受人' : sourceId === 'unitList' ? '單位' : '商品';
    toggle.setAttribute('aria-label', `展開${itemLabel}清單`);
    toggle.title = `展開${itemLabel}清單`;

    let list = document.createElement('div');
    list.id = 'autocomplete-options-' + (++autocompleteSequence);
    list.className = 'autocomplete-options';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', `${itemLabel}建議`);
    list.hidden = true;
    wrapper.append(toggle, list);

    input.dataset.autocompleteBound = 'true';
    input.classList.add('autocomplete-input');
    input.removeAttribute('list');
    input.removeAttribute('data-autocomplete-source');
    input.autocomplete = 'off';
    input.style.flex = '1 1 auto';
    input.style.width = '1%';
    input.style.minWidth = '0';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-label', input.getAttribute('aria-label') || input.placeholder || itemLabel);
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', list.id);
    toggle.setAttribute('aria-controls', list.id);
    toggle.setAttribute('aria-expanded', 'false');

    let activeIndex = -1;

    function closeList() {
        if (activeAutocompleteCloser === closeList) activeAutocompleteCloser = null;
        list.hidden = true;
        wrapper.classList.remove('is-open');
        list.classList.remove('opens-above');
        input.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-expanded', 'false');
        activeIndex = -1;
    }

    function updateActiveOption() {
        Array.from(list.children).forEach((option, index) => {
            let active = index === activeIndex;
            option.setAttribute('aria-selected', active ? 'true' : 'false');
            option.classList.toggle('is-active', active);
        });
        if (activeIndex >= 0) list.children[activeIndex].scrollIntoView({ block: 'nearest' });
    }

    function renderList(forceOpen) {
        let options = Array.from(source.options, option => option.value);
        let query = input.value.trim().toLocaleLowerCase();
        let matches = options.filter(value => !query || value.toLocaleLowerCase().includes(query));

        list.replaceChildren();
        activeIndex = -1;
        matches.forEach(value => {
            let option = document.createElement('button');
            option.type = 'button';
            option.className = 'autocomplete-option';
            option.setAttribute('role', 'option');
            option.setAttribute('aria-selected', 'false');
            option.textContent = value;
            option.addEventListener('mousedown', event => event.preventDefault());
            option.addEventListener('click', () => {
                input.value = value;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                closeList();
            });
            list.appendChild(option);
        });

        let isOpen = matches.length > 0 && (forceOpen || query !== '');
        if (isOpen && activeAutocompleteCloser && activeAutocompleteCloser !== closeList) {
            activeAutocompleteCloser();
        }
        if (isOpen) activeAutocompleteCloser = closeList;
        else if (activeAutocompleteCloser === closeList) activeAutocompleteCloser = null;
        let rect = wrapper.getBoundingClientRect();
        let estimatedHeight = Math.min(240, matches.length * 34);
        let opensAbove = window.innerHeight - rect.bottom < estimatedHeight && rect.top > estimatedHeight;
        list.hidden = !isOpen;
        list.classList.toggle('opens-above', isOpen && opensAbove);
        wrapper.classList.toggle('is-open', isOpen);
        input.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    }

    input.addEventListener('input', () => renderList(false));
    input.addEventListener('focus', () => {
        if (input.value.trim()) renderList(false);
    });
    input.addEventListener('blur', closeList);
    input.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown') {
            if (list.hidden) renderList(true);
            if (list.children.length > 0) {
                activeIndex = Math.min(activeIndex + 1, list.children.length - 1);
                updateActiveOption();
            }
            event.preventDefault();
        } else if (event.key === 'ArrowUp' && !list.hidden) {
            activeIndex = Math.max(activeIndex - 1, 0);
            updateActiveOption();
            event.preventDefault();
        } else if (event.key === 'Enter' && activeIndex >= 0) {
            list.children[activeIndex].click();
            event.preventDefault();
        } else if (event.key === 'Escape' && !list.hidden) {
            closeList();
            event.preventDefault();
        }
    });
    toggle.addEventListener('mousedown', event => event.preventDefault());
    toggle.addEventListener('click', () => {
        let shouldOpen = list.hidden;
        input.focus({ preventScroll: true });
        if (shouldOpen) renderList(true);
        else closeList();
    });
}

function updateUnitDatalist() {
    let datalist = document.getElementById('unitList');
    if (!datalist) return;
    datalist.innerHTML = '';
    getUnitDB().forEach(u => {
        let option = document.createElement('option');
        option.value = u;
        datalist.appendChild(option);
    });
}

function updateProductDatalist() {
    let datalist = document.getElementById('productList');
    if (!datalist) return;
    datalist.innerHTML = '';
    let db = getProductDB();
    for (let name in db) {
        let option = document.createElement('option');
        option.value = name;
        datalist.appendChild(option);
    }
}

/*
 * 買受人輸入框的自動完成：正式客戶名單 ∪ 目前輸入的文字。
 * selectedClientSelect（客戶管理彈窗）只用正式名單，所以刪掉的客戶
 * 不會像以前那樣被硬編碼回填，也不會因為打過一次就變成「刪不掉」的幽靈客戶。
 */
function updateClientDatalist() {
    let clients = getClientsDB();
    let clientSet = new Set(clients);

    let datalist = document.getElementById('clientList');
    if (datalist) {
        datalist.innerHTML = '';
        let autocomplete = new Set(clientSet);
        let currentBuyer = getElementText('buyer').trim();
        if (currentBuyer) autocomplete.add(currentBuyer);
        autocomplete.forEach(c => {
            let option = document.createElement('option');
            option.value = c;
            datalist.appendChild(option);
        });
    }

    let select = document.getElementById('selectedClientSelect');
    if (!select) return;
    let currentSelected = select.value;
    select.innerHTML = '';
    clients.forEach(c => {
        let opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        select.appendChild(opt);
    });
    if (clientSet.has(currentSelected)) {
        select.value = currentSelected;
    } else if (clients.length > 0) {
        select.value = clients[0];
    }
}

function updateDatalist() {
    updateProductDatalist();
    updateClientDatalist();
}

/* 買受人變更（離開焦點 / Enter）或按下重新套用按鈕時，才依專屬價重算全單價 */
function onBuyerChange() {
    let buyer = getElementText('buyer').trim();
    document.querySelectorAll('#itemTableBody tr').forEach(tr => {
        let nameInput = tr.querySelector('.item-name');
        let priceInput = tr.querySelector('.item-price');
        if (!nameInput || !priceInput) return;
        let productName = nameInput.value.trim();
        if (!productName) return;
        priceInput.value = getProductPriceForClient(productName, buyer);
        updateRowAmount(tr);
    });
    handleUserAction();
}

/* ------------------------------ 事件委派 ------------------------------ */

const DELEGATED_CLICKS = {
    'delete-row': btn => deleteRow(btn.closest('tr')),
    'load-history': btn => loadHistoryItem(btn.dataset.id),
    'delete-history': btn => deleteHistoryItem(btn.dataset.id),
    'delete-unit': btn => deleteUnit(btn.dataset.unit),
    'delete-product': btn => deleteMemoryItem(btn.dataset.name),
    'delete-client-price': btn => deleteClientCustomPrice(btn.dataset.client, btn.dataset.product),
    'delete-client': () => deleteClient(getClientSelectValue()),
    'report-preset': btn => applyReportPreset(btn.dataset.preset),
    'close-modal': btn => {
        let target = btn.dataset.target;
        if (target === 'memoryModal') closeMemoryModal();
        else if (target === 'clientModal') closeClientModal();
        else closeModal(target);
    }
};

const DELEGATED_FIELDS = {
    'product-unit': el => updateMemoryData(el.dataset.name, 'unit', el.value),
    'product-price': el => updateMemoryData(el.dataset.name, 'price', el.value),
    'client-price': el => updateClientCustomPrice(el.dataset.client, el.dataset.product, el.value)
};

document.addEventListener('click', function (e) {
    let btn = e.target.closest('button[data-action]');
    if (!btn) return;
    let handler = DELEGATED_CLICKS[btn.dataset.action];
    if (handler) handler(btn);
});

document.addEventListener('change', function (e) {
    let el = e.target.closest('[data-field]');
    if (!el) return;
    let handler = DELEGATED_FIELDS[el.dataset.field];
    if (handler) handler(el);
});

/* ------------------------------ 靜態綁定 ------------------------------ */

const STATIC_BINDINGS = {
    reconnectBtn: reconnectLocalFile,
    restoreBtn: restoreFileBackup,
    linkFileBtn: linkLocalFile,
    openFileBtn: openLocalFile,
    reapplyPriceBtn: onBuyerChange,
    newInvoiceBtn: createNewInvoice,
    addRowBtn: function () { addRow(); handleUserAction(); },
    saveHistoryBtn: saveToHistory,
    openHistoryBtn: openHistoryModal,
    openMemoryBtn: openMemoryModal,
    openClientBtn: openClientModal,
    openReportBtn: openReportModal,
    printReportBtn: printReport,
    printBtn: validateAndPrint,
    addUnitBtn: addNewUnit,
    addProductBtn: addNewMemoryItem,
    addClientBtn: addNewClient,
    deleteClientBtn: function () { deleteClient(getClientSelectValue()); },
    clearClientBtn: deleteClientPricing,
    addClientPriceBtn: addCustomPriceForClient
};

function bindStaticButtons() {
    Object.keys(STATIC_BINDINGS).forEach(id => {
        let el = document.getElementById(id);
        if (el) el.addEventListener('click', STATIC_BINDINGS[id]);
    });

    ['buyer', 'newMemUnit', 'newClientProdName'].forEach(id => {
        bindAutocomplete(document.getElementById(id));
    });

    let select = document.getElementById('selectedClientSelect');
    if (select) select.addEventListener('change', renderClientPricingTable);

    let shopName = document.getElementById('shopNameInput');
    if (shopName) shopName.addEventListener('change', function () {
        shopName.value = setShopName(shopName.value);
    });

    let signature = document.getElementById('signatureToggle');
    if (signature) signature.addEventListener('change', function () {
        signature.checked = setShowSignature(signature.checked);
    });

    let reportClient = document.getElementById('reportClientSelect');
    if (reportClient) reportClient.addEventListener('change', renderReport);
    ['reportFrom', 'reportTo'].forEach(id => {
        let el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('change', function () {
            markReportPreset('');
            renderReport();
        });
    });

    ['buyer', 'invoiceNo', 'invoiceDate'].forEach(id => {
        let el = document.getElementById(id);
        if (el) el.addEventListener('input', handleUserAction);
    });
    let buyerEl = document.getElementById('buyer');
    if (buyerEl) buyerEl.addEventListener('change', onBuyerChange);
}

/*
 * 檔內欄位與 localStorage 鍵的對應若錯位（例如 STORAGE_KEYS 改名而對應表漏改），
 * 資料會被寫進錯誤的鍵而靜默遺失。啟動時先大聲確認，避免重蹈覆轍。
 */
function validateStoreMapping() {
    let missing = Object.keys(STORE_TO_KEY).filter(field => !STORE_TO_KEY[field]);
    if (missing.length === 0) return true;
    console.error('儲存欄位對應不完整', missing);
    alert('內部錯誤：儲存欄位對應不完整（' + missing.join(', ') + '），資料可能無法正確存檔，請更新檔案後再使用。');
    return false;
}

function initCompatNotice() {
    let notices = [];
    if (!supportsFileSystemAccess()) {
        notices.push('此瀏覽器不支援「本機檔案自動存檔」（File System Access API），資料只會存在瀏覽器的 localStorage 中。請改用 Chrome 或 Edge。');
    }
    if (window.location.protocol === 'file:') {
        notices.push('目前以 file:// 開啟：部分瀏覽器（Firefox、Safari）會封鎖此協定下的 IndexedDB，導致「記住檔案位置」失效。若重開頁面後需要重新選檔，屬正常現象。');
    }
    if (notices.length === 0) return;
    let el = document.getElementById('compatNotice');
    el.innerHTML = notices.map(n => `<div>⚠️ ${esc(n)}</div>`).join('');
    el.style.display = 'block';
}

function flushSaveOnExit() {
    if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
    }
    runSaveQueue();
}

window.addEventListener('pagehide', flushSaveOnExit);
window.addEventListener('beforeunload', flushSaveOnExit);

/* ------------------------------ 啟動 ------------------------------ */

window.addEventListener('DOMContentLoaded', async function () {
    let versionEl = document.getElementById('appVersion');
    if (versionEl) versionEl.textContent = 'v' + APP_VERSION;
    bindStaticButtons();
    if (!validateStoreMapping()) return;
    initCompatNotice();
    initPaperSelectors();
    applyDocumentTitle();
    getClientsDB();
    updateUnitDatalist();
    updateDatalist();

    try {
        let stored = await loadHandleFromIDB();
        if (stored) {
            rememberedHandle = stored;
            document.getElementById('reconnectBtn').style.display = 'inline-block';
            setSaveStatus('warn', '尚未啟用本機自動存檔：', `找到上次檔案 [<strong>${esc(stored.name)}</strong>]，請點擊右側「⚡ 啟用自動存檔」後才會開始寫入。`);
        }
    } catch (e) {
        console.error('讀取記憶的檔案位置失敗', e);
    }

    showRestoreButton(readRaw(STORAGE_KEYS.backup) !== null);
    renderCurrentState();
});
