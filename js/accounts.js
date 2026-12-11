window.CURRENT_PAGE_ID = 'accounts';

        function syncPageCloudBox() {
            const inp = document.getElementById('page-gdrive-client-id');
            if (inp && window.gdriveConfig) {
                inp.value = window.gdriveConfig.clientId || '';
            }
            const badge = document.getElementById('page-cloud-sync-badge');
            if (badge && window.gdriveConfig) {
                badge.textContent = window.gdriveConfig.lastSyncTime || (window.gdriveConfig.clientId ? '已就緒，可隨時同步' : '尚未填入 Client ID');
            }
        }

        function savePageGDriveClientId() {
            const inp = document.getElementById('page-gdrive-client-id');
            if (!inp) return;
            window.gdriveConfig.clientId = inp.value.trim();
            saveGDriveConfig();
            renderSharedChrome(window.CURRENT_PAGE_ID);
            syncPageCloudBox();
            showToast('已儲存 Google OAuth Client ID！');
        }

        function populateAccountCurrencyOptions() {
            const codes = Object.keys(window.currencyRegistry);
            const accCurr = document.getElementById('acc-currency');
            const prev = accCurr.value || 'HKD';
            accCurr.innerHTML = codes.map(c => `<option value="${c}">${getCurrencyDisplayOption(c)}</option>`).join('');
            accCurr.value = codes.includes(prev) ? prev : 'HKD';
        }

        function handleAddAccount(e) {
            e.preventDefault();
            const category = document.querySelector('input[name="acc-category"]:checked').value;
            const institutionName = document.getElementById('acc-institution').value.trim();
            const subAccountName = document.getElementById('acc-subname').value.trim();
            const currency = document.getElementById('acc-currency').value;
            const initialBalance = parseFloat(document.getElementById('acc-balance').value) || 0;
            const flat = parseFloat(document.getElementById('acc-fee-flat').value) || 0;
            const pct = parseFloat(document.getElementById('acc-fee-pct').value) || 0;

            if (!institutionName || !subAccountName) return;

            window.db.accounts.push({
                id: 'acc_' + Date.now(), category, institutionName, subAccountName,
                currency, initialBalance, feeRule: { flat, pct }
            });

            document.getElementById('account-form').reset();
            saveDatabase();
            showToast(`已新增戶口：${institutionName} - ${subAccountName}`);
        }

        function deleteAccount(id) {
            const used = window.db.cashflows.some(c => c.accountId === id || c.fromAccountId === id || c.toAccountId === id)
                      || window.db.holdings.some(h => h.accountId === id);
            if (used) {
                showToast('無法刪除：此戶口下仍有交易或持倉紀錄。', 'error');
                return;
            }
            window.db.accounts = window.db.accounts.filter(a => a.id !== id);
            saveDatabase();
            showToast('已刪除該戶口設定');
        }

        function renderAccountsList() {
            const listEl = document.getElementById('accounts-list');
            listEl.innerHTML = window.db.accounts.map(acc => {
                const currentBal = getAccountDynamicBalance(acc);
                const badge = acc.category === 'broker'
                    ? '<span class="text-[10px] px-2 py-0.5 rounded bg-purple-500/15 text-purple-400 border border-purple-500/30">📱 投資平台 App</span>'
                    : '<span class="text-[10px] px-2 py-0.5 rounded bg-blue-500/15 text-blue-400 border border-blue-500/30">🏦 銀行戶口</span>';

                const feeRuleText = (acc.feeRule && (acc.feeRule.flat > 0 || acc.feeRule.pct > 0))
                    ? `預設手續費: 最低 ${acc.currency} ${acc.feeRule.flat} 或 ${acc.feeRule.pct}%`
                    : '無預設交易手續費';

                return `
                    <div class="bg-terminal-bg border border-terminal-border rounded-xl p-3.5 flex flex-col justify-between">
                        <div>
                            <div class="flex items-center justify-between gap-2 mb-1.5">
                                ${badge}
                                <button onclick="deleteAccount('${acc.id}')" class="text-xs text-terminal-muted hover:text-rose-400">刪除</button>
                            </div>
                            <div class="font-bold text-white text-sm">${acc.institutionName}</div>
                            <div class="text-xs text-terminal-muted">${acc.subAccountName}</div>
                            <div class="text-[10px] font-mono text-purple-300 mt-1.5">${feeRuleText}</div>
                        </div>
                        <div class="mt-3 pt-2 border-t border-terminal-border flex items-baseline justify-between">
                            <span class="text-[11px] text-terminal-muted">當前結餘 (${acc.currency})</span>
                            <span class="font-mono font-bold text-sm text-white tabular-nums">${acc.currency} ${currentBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function exportBackupJSON() {
            const payload = { db: window.db, fxStore: window.fxStore, currencyRegistry: window.currencyRegistry };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `FinPulse_MultiCurrency_Backup_${getRelativeDate(0)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            showToast('已匯出完整多幣別、匯率與戶口 JSON 備份！');
        }

        function importBackupJSON(event) {
            const file = event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const parsed = JSON.parse(e.target.result);
                    const importedDb = parsed.db ? parsed.db : parsed;
                    if (importedDb.accounts && importedDb.cashflows && importedDb.holdings) {
                        window.db = importedDb;
                        if (parsed.fxStore) {
                            window.fxStore = parsed.fxStore;
                            localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(window.fxStore));
                        }
                        if (parsed.currencyRegistry) {
                            window.currencyRegistry = { ...DEFAULT_CURRENCY_REGISTRY, ...parsed.currencyRegistry };
                            saveCurrencyRegistry();
                        }
                        saveDatabase();
                        renderSharedChrome(window.CURRENT_PAGE_ID);
                        showToast('成功匯入備份資料！');
                    } else {
                        showToast('檔案格式不正確', 'error');
                    }
                } catch (err) {
                    showToast('解析 JSON 失敗', 'error');
                }
            };
            reader.readAsText(file);
            event.target.value = '';
        }

        function resetToDemoData() {
            window.db = JSON.parse(JSON.stringify(DEFAULT_DATA));
            window.fxStore = JSON.parse(JSON.stringify(DEFAULT_FX_RATES));
            window.currencyRegistry = JSON.parse(JSON.stringify(DEFAULT_CURRENCY_REGISTRY));
            localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(window.fxStore));
            saveCurrencyRegistry();
            saveDatabase();
            renderSharedChrome(window.CURRENT_PAGE_ID);
            showToast('已重置為含澳元 (AUD) 等多幣別預設範例資料');
        }

        window.onPageDataUpdated = function() {
            populateAccountCurrencyOptions();
            renderAccountsList();
            syncPageCloudBox();
        };

        window.onload = function() {
            renderSharedChrome(window.CURRENT_PAGE_ID);
            window.onPageDataUpdated();
        };
