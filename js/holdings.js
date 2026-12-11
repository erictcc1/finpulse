window.CURRENT_PAGE_ID = 'holdings';
        let currentPlatformFilter = 'ALL';

        // 保留最多 7 位小數並去除多餘尾零，避免 2 位小數截斷影響利息計算
        function roundUpTo7Decimals(val) {
            const num = Number(val);
            if (!isFinite(num)) return 0;
            return Math.round((num + Number.EPSILON) * 1e7) / 1e7;
        }

        function formatRate7(val) {
            if (val === null || val === undefined || val === '' || !isFinite(Number(val))) return '—';
            const clean = roundUpTo7Decimals(val);
            return `${clean.toFixed(7).replace(/\.?0+$/, '')}%`;
        }

        function populateHoldingAccounts() {
            const sortedBrokersFirst = [...window.db.accounts].sort((a, b) => (a.category === 'broker' ? -1 : 1));
            const optionsHtml = sortedBrokersFirst.map(a =>
                `<option value="${a.id}">${a.category === 'broker' ? '📱 [平台]' : '🏦 [銀行]'} ${a.institutionName} - ${a.subAccountName} (${a.currency})</option>`
            ).join('');

            const hdAcc = document.getElementById('hd-account');
            const prevHdAcc = hdAcc.value;
            hdAcc.innerHTML = optionsHtml;
            if (prevHdAcc && [...hdAcc.options].some(o => o.value === prevHdAcc)) hdAcc.value = prevHdAcc;

            const editAcc = document.getElementById('edit-hd-account');
            if (editAcc) {
                const prevEditAcc = editAcc.value;
                editAcc.innerHTML = optionsHtml;
                if (prevEditAcc && [...editAcc.options].some(o => o.value === prevEditAcc)) editAcc.value = prevEditAcc;
            }

            applyAccountFeeDefaultToHolding();
        }

        function applyAccountFeeDefaultToHolding() {
            const acc = window.db.accounts.find(a => a.id === document.getElementById('hd-account').value);
            if (!acc) return;
            document.getElementById('hd-curr-1').textContent = acc.currency;
            document.getElementById('hd-fee-curr-label').textContent = acc.currency;
            const principal = parseFloat(document.getElementById('hd-principal').value) || 0;
            document.getElementById('hd-broker-fee').value = calculateAccountDefaultFee(acc, principal);
            autoCalcHoldingActualCost();
        }

        function autoCalcHoldingActualCost() {
            const principal = parseFloat(document.getElementById('hd-principal').value) || 0;
            const price = parseFloat(document.getElementById('hd-purchase-price').value) || 100;
            const fee = parseFloat(document.getElementById('hd-broker-fee').value) || 0;
            if (principal > 0) {
                document.getElementById('hd-actual-cost').value = ((principal * (price / 100)) + fee).toFixed(2);
            }
        }

        function handleAddHolding(e) {
            e.preventDefault();
            const accountId = document.getElementById('hd-account').value;
            const assetType = document.getElementById('hd-type').value;
            const name = document.getElementById('hd-name').value.trim();
            const principal = parseFloat(document.getElementById('hd-principal').value);
            const rawPrice = document.getElementById('hd-purchase-price').value;
            const purchasePrice = rawPrice === '' ? null : parseFloat(rawPrice);
            const brokerFee = parseFloat(document.getElementById('hd-broker-fee').value) || 0;
            const actualCost = parseFloat(document.getElementById('hd-actual-cost').value);
            const couponRate = roundUpTo7Decimals(parseFloat(document.getElementById('hd-coupon').value) || 0);
            const rawYield = document.getElementById('hd-yield').value;
            const yieldRate = rawYield === '' ? null : roundUpTo7Decimals(parseFloat(rawYield));
            const startDate = document.getElementById('hd-start-date').value;
            const maturityDate = document.getElementById('hd-maturity-date').value;
            const payoutNote = document.getElementById('hd-payout-note').value.trim();

            if (!accountId || !name || isNaN(principal) || isNaN(actualCost)) return;

            window.db.holdings.push({
                id: 'hd_' + Date.now(), accountId, assetType, name, principal, purchasePrice,
                brokerFee, actualCost, couponRate, yieldRate, startDate, maturityDate,
                payoutNote: payoutNote || '到期一次結算'
            });

            document.getElementById('holding-form').reset();
            document.getElementById('hd-purchase-price').value = '100';
            document.getElementById('hd-start-date').value = getRelativeDate(0);
            document.getElementById('hd-maturity-date').value = getRelativeDate(180);
            saveDatabase();
            showToast(`已新增持倉：${name}`);
        }

        // ====================================================================
        // 編輯 / 更改既有持倉資料
        // ====================================================================
        function openEditHoldingModal(id) {
            const h = window.db.holdings.find(item => item.id === id);
            if (!h) return;

            populateHoldingAccounts();
            document.getElementById('edit-hd-id').value = h.id;
            document.getElementById('edit-hd-account').value = h.accountId;
            document.getElementById('edit-hd-type').value = h.assetType || 'treasury';
            document.getElementById('edit-hd-name').value = h.name || '';
            document.getElementById('edit-hd-principal').value = h.principal ?? '';
            document.getElementById('edit-hd-purchase-price').value = (h.purchasePrice === null || h.purchasePrice === undefined) ? '' : h.purchasePrice;
            document.getElementById('edit-hd-broker-fee').value = h.brokerFee ?? 0;
            document.getElementById('edit-hd-actual-cost').value = h.actualCost ?? '';
            document.getElementById('edit-hd-coupon').value = h.couponRate ?? 0;
            document.getElementById('edit-hd-yield').value = (h.yieldRate === null || h.yieldRate === undefined) ? '' : h.yieldRate;
            document.getElementById('edit-hd-start-date').value = h.startDate || getRelativeDate(0);
            document.getElementById('edit-hd-maturity-date').value = h.maturityDate || getRelativeDate(90);
            document.getElementById('edit-hd-payout-note').value = h.payoutNote || '';

            document.getElementById('edit-holding-modal').classList.remove('hidden');
        }

        function closeEditHoldingModal() {
            document.getElementById('edit-holding-modal').classList.add('hidden');
        }

        function handleSaveEditHolding(e) {
            e.preventDefault();
            const id = document.getElementById('edit-hd-id').value;
            const idx = window.db.holdings.findIndex(item => item.id === id);
            if (idx === -1) return;

            const rawPrice = document.getElementById('edit-hd-purchase-price').value;
            const rawYield = document.getElementById('edit-hd-yield').value;

            window.db.holdings[idx] = {
                ...window.db.holdings[idx],
                accountId: document.getElementById('edit-hd-account').value,
                assetType: document.getElementById('edit-hd-type').value,
                name: document.getElementById('edit-hd-name').value.trim(),
                principal: parseFloat(document.getElementById('edit-hd-principal').value) || 0,
                purchasePrice: rawPrice === '' ? null : parseFloat(rawPrice),
                brokerFee: parseFloat(document.getElementById('edit-hd-broker-fee').value) || 0,
                actualCost: parseFloat(document.getElementById('edit-hd-actual-cost').value) || 0,
                couponRate: roundUpTo7Decimals(parseFloat(document.getElementById('edit-hd-coupon').value) || 0),
                yieldRate: rawYield === '' ? null : roundUpTo7Decimals(parseFloat(rawYield)),
                startDate: document.getElementById('edit-hd-start-date').value,
                maturityDate: document.getElementById('edit-hd-maturity-date').value,
                payoutNote: document.getElementById('edit-hd-payout-note').value.trim()
            };

            closeEditHoldingModal();
            saveDatabase();
            showToast(`已更新持倉：${window.db.holdings[idx].name}`);
        }

        function settleHoldingMaturity(id) {
            const h = window.db.holdings.find(item => item.id === id);
            if (!h) return;
            const acc = window.db.accounts.find(a => a.id === h.accountId);
            const currency = acc ? acc.currency : 'USD';
            const totalDays = Math.max(1, Math.ceil((new Date(h.maturityDate) - new Date(h.startDate)) / (1000 * 60 * 60 * 24)));
            const couponDec = roundUpTo7Decimals(h.couponRate || 0) / 100;
            const estNetProfit = +((h.principal - h.actualCost) + (h.principal * couponDec * (totalDays / 365))).toFixed(2);

            openSettleConfirmModal(h, currency, estNetProfit);
        }

        function openSettleConfirmModal(h, currency, estNetProfit) {
            const existing = document.getElementById('settle-confirm-modal');
            if (existing) existing.remove();

            const modal = document.createElement('div');
            modal.id = 'settle-confirm-modal';
            modal.className = 'fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4';
            modal.innerHTML = `
                <div class="bg-[#131722] border border-slate-700/80 rounded-2xl max-w-md w-full p-5 shadow-2xl">
                    <h3 class="text-base font-bold text-white mb-1">確認到期結算入帳</h3>
                    <p class="text-xs text-slate-400 mb-4">${h.name}（${currency}）</p>
                    <div class="bg-[#0b0e14] border border-slate-800 rounded-xl p-3 mb-4 text-xs flex justify-between items-center">
                        <span class="text-slate-400">系統預估淨收益</span>
                        <span class="font-mono font-semibold text-emerald-400">${currency} ${estNetProfit}</span>
                    </div>
                    <label class="block text-xs text-slate-300 mb-1.5">實際入帳金額（留空則使用預估值）</label>
                    <input id="settle-actual-input" type="number" step="0.01" placeholder="${estNetProfit}"
                        class="w-full bg-[#0b0e14] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-emerald-500 mb-5" />
                    <div class="flex justify-end gap-2.5">
                        <button type="button" id="settle-cancel-btn" class="px-4 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition">取消</button>
                        <button type="button" id="settle-confirm-btn" class="px-4 py-2 rounded-xl text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition">確認</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            const input = document.getElementById('settle-actual-input');
            const closeModal = () => modal.remove();

            document.getElementById('settle-cancel-btn').onclick = closeModal;
            modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

            document.getElementById('settle-confirm-btn').onclick = () => {
                const raw = input.value.trim();
                const finalAmount = raw === '' ? estNetProfit : parseFloat(raw);
                if (isNaN(finalAmount)) {
                    showToast('請輸入有效的數字');
                    return;
                }
                const rounded = +finalAmount.toFixed(2);
                window.db.cashflows.push({
                    id: 'cf_mat_' + Date.now(),
                    accountId: h.accountId,
                    type: rounded < 0 ? 'expense' : 'income',
                    category: '債息/派息',
                    amount: Math.abs(rounded),
                    fee: 0,
                    feeCurrency: currency,
                    date: getRelativeDate(0),
                    note: `[到期結算] ${h.name} 淨收益入帳`
                });
                window.db.holdings = window.db.holdings.filter(item => item.id !== h.id);
                saveDatabase();
                closeModal();
                showToast(`已完成到期結算！${rounded < 0 ? '虧損' : '淨賺'} ${currency} ${Math.abs(rounded)} 已計入該平台現金流`);
            };

            setTimeout(() => input.focus(), 50);
        }

        function deleteHolding(id) {
            window.db.holdings = window.db.holdings.filter(h => h.id !== id);
            saveDatabase();
            showToast('已移除該筆持倉');
        }

        function setPlatformFilter(platformId) {
            currentPlatformFilter = platformId;
            renderHoldings();
        }

        function renderHoldings() {
            const pillsContainer = document.getElementById('platform-filter-pills');
            const usedAccIds = [...new Set(window.db.holdings.map(h => h.accountId))];

            let pillsHtml = `<button onclick="setPlatformFilter('ALL')" class="px-3 py-1.5 rounded-lg text-xs font-medium border transition ${currentPlatformFilter === 'ALL' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-terminal-card border-terminal-border text-terminal-muted hover:text-white'}">全部平台 (${window.db.holdings.length})</button>`;

            usedAccIds.forEach(accId => {
                const acc = window.db.accounts.find(a => a.id === accId);
                if (!acc) return;
                const count = window.db.holdings.filter(h => h.accountId === accId).length;
                const active = currentPlatformFilter === accId;
                pillsHtml += `<button onclick="setPlatformFilter('${accId}')" class="px-3 py-1.5 rounded-lg text-xs font-medium border transition ${active ? 'bg-purple-600 border-purple-500 text-white' : 'bg-terminal-card border-terminal-border text-terminal-muted hover:text-white'}">${acc.institutionName} (${count})</button>`;
            });
            pillsContainer.innerHTML = pillsHtml;

            const grid = document.getElementById('holdings-grid');
            const filtered = window.db.holdings.filter(h => currentPlatformFilter === 'ALL' || h.accountId === currentPlatformFilter);

            if (filtered.length === 0) {
                grid.innerHTML = `<div class="col-span-full bg-terminal-card border border-terminal-border rounded-2xl p-8 text-center text-terminal-muted text-sm">尚無持倉紀錄，請在上方登記或由試算機轉入。</div>`;
                return;
            }

            const typeLabels = {
                treasury: { label: '國債 Treasury', cls: 'bg-blue-500/15 text-blue-400 border-blue-500/30' },
                deposit: { label: '定存 Deposit', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
                futures: { label: '期貨 Futures', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
                ipo: { label: 'IPO 認購', cls: 'bg-purple-500/15 text-purple-400 border-purple-500/30' }
            };

            grid.innerHTML = filtered.map(h => {
                const acc = window.db.accounts.find(a => a.id === h.accountId);
                const curr = acc ? acc.currency : 'USD';
                const platformName = acc ? `${acc.institutionName} · ${acc.subAccountName}` : '未指定平台';
                const tInfo = typeLabels[h.assetType] || typeLabels.treasury;

                const daysLeft = Math.ceil((new Date(h.maturityDate) - new Date()) / (1000 * 60 * 60 * 24));
                const totalDays = Math.max(1, Math.ceil((new Date(h.maturityDate) - new Date(h.startDate)) / (1000 * 60 * 60 * 24)));
                const couponDec = roundUpTo7Decimals(h.couponRate || 0) / 100;
                const estTotalProfit = (h.principal - h.actualCost) + (h.principal * couponDec * (totalDays / 365));

                const convertedProfitNote = (window.currencyDisplayMode === 'converted' && curr !== window.baseCurrency)
                    ? (() => {
                        const conv = convertCurrency(estTotalProfit, curr, window.baseCurrency);
                        return conv === null
                            ? `<span class="block text-[10px] text-rose-400">未設匯率 / 匯率待填</span>`
                            : `<span class="block text-[10px] text-terminal-muted">≈ ${formatMoney(conv, window.baseCurrency, 0)}</span>`;
                    })()
                    : '';

                const daysBadge = daysLeft <= 0
                    ? `<span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-xs font-bold">已到期</span>`
                    : `<span class="px-2 py-0.5 rounded ${daysLeft <= 30 ? 'bg-amber-500/20 text-amber-400' : 'bg-terminal-bg text-terminal-text'} border border-terminal-border font-mono text-xs">剩餘 ${daysLeft} 天</span>`;

                return `
                    <div class="bg-terminal-card border border-terminal-border rounded-2xl p-4 sm:p-5 flex flex-col justify-between hover:border-blue-500/40 transition">
                        <div>
                            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <div class="flex items-center gap-2">
                                    <span class="text-[11px] px-2 py-0.5 rounded border ${tInfo.cls} font-medium">${tInfo.label}</span>
                                    <span class="text-xs text-purple-300 font-medium">📱 ${platformName}</span>
                                </div>
                                ${daysBadge}
                            </div>

                            <h4 class="font-bold text-white text-base mb-3">${h.name}</h4>

                            <div class="grid grid-cols-3 gap-2 bg-terminal-bg rounded-xl p-3 border border-terminal-border text-xs">
                                <div>
                                    <div class="text-terminal-muted text-[11px]">面值 / 本金</div>
                                    <div class="font-mono font-bold text-white mt-0.5">${curr} ${h.principal.toLocaleString()}</div>
                                </div>
                                <div>
                                    <div class="text-terminal-muted text-[11px]">實際購入成本</div>
                                    <div class="font-mono font-bold text-amber-400 mt-0.5">${curr} ${h.actualCost.toLocaleString()}</div>
                                </div>
                                <div>
                                    <div class="text-terminal-muted text-[11px]">預估到期淨賺</div>
                                    <div class="font-mono font-bold text-terminal-up mt-0.5">+${curr} ${estTotalProfit.toFixed(2)}</div>
                                    ${convertedProfitNote}
                                </div>
                            </div>

                            <div class="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-3 text-xs">
                                <div class="flex justify-between"><span class="text-terminal-muted">息率 / 孳息率：</span><span class="font-mono text-white">${formatRate7(h.couponRate)} / <span class="text-emerald-400 font-bold">${formatRate7(h.yieldRate)}</span></span></div>
                                <div class="flex justify-between"><span class="text-terminal-muted">平台手續費：</span><span class="font-mono text-amber-400">${curr} ${(h.brokerFee || 0).toFixed(2)}</span></div>
                                <div class="flex justify-between"><span class="text-terminal-muted">開始日：</span><span class="font-mono text-terminal-text">${h.startDate}</span></div>
                                <div class="flex justify-between"><span class="text-terminal-muted">到期日：</span><span class="font-mono text-amber-300 font-semibold">${h.maturityDate}</span></div>
                            </div>
                        </div>

                        <div class="mt-3 pt-2.5 border-t border-terminal-border flex items-center justify-between gap-2 text-xs">
                            <span class="text-terminal-muted truncate">📅 ${h.payoutNote}</span>
                            <div class="flex items-center gap-2 shrink-0">
                                <button type="button" onclick="openEditHoldingModal('${h.id}')" class="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/30 transition">編輯</button>
                                <button type="button" onclick="settleHoldingMaturity('${h.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 transition">到期結算入帳</button>
                                <button type="button" onclick="deleteHolding('${h.id}')" class="text-terminal-muted hover:text-rose-400">移除</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // 若由試算機頁面一鍵轉入，自動預填表單
        function checkPromotedDraftFromCalc() {
            try {
                const raw = localStorage.getItem(PROMOTE_DRAFT_KEY);
                if (!raw) return;
                const draft = JSON.parse(raw);
                localStorage.removeItem(PROMOTE_DRAFT_KEY);

                if (draft.accountId) document.getElementById('hd-account').value = draft.accountId;
                applyAccountFeeDefaultToHolding();

                document.getElementById('hd-type').value = draft.assetType || 'treasury';
                document.getElementById('hd-name').value = draft.title || '';
                document.getElementById('hd-principal').value = draft.principal || '';
                document.getElementById('hd-purchase-price').value = 100;
                document.getElementById('hd-broker-fee').value = draft.fees || 0;
                document.getElementById('hd-actual-cost').value = ((draft.principal || 0) + (draft.fees || 0)).toFixed(2);
                document.getElementById('hd-coupon').value = draft.rates ? draft.rates.mid : '';
                document.getElementById('hd-yield').value = draft.rates ? draft.rates.mid : '';
                if (draft.startDate) document.getElementById('hd-start-date').value = draft.startDate;
                if (draft.targetDate) document.getElementById('hd-maturity-date').value = draft.targetDate;
                document.getElementById('hd-payout-note').value = `由 ${draft.savedDate || getRelativeDate(0)} 試算草稿轉入`;

                showToast('已自動帶入試算草稿數據，確認後按「+ 儲存」即可寫入持倉！');
            } catch (e) {}
        }

        window.onPageDataUpdated = function() {
            populateHoldingAccounts();
            renderHoldings();
        };

        window.onload = function() {
            document.getElementById('hd-start-date').value = getRelativeDate(0);
            document.getElementById('hd-maturity-date').value = getRelativeDate(180);
            renderSharedChrome(window.CURRENT_PAGE_ID);
            window.onPageDataUpdated();
            checkPromotedDraftFromCalc();
        };
