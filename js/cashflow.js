window.CURRENT_PAGE_ID = 'cashflow';
        const EXPENSE_CATEGORIES = ['日常餐飲', '住屋與水電', '交通與出行', '購物與娛樂', '投資認購扣款', '稅項與保險', '銀行/平台手續費', '其他支出'];
        const INCOME_CATEGORIES = ['薪金收入', '債息/派息', '定存利息', '期貨/投資平倉', '股息/分紅', '其他入帳'];

        function populateCashflowSelectors() {
            const allOptionsHtml = window.db.accounts.map(a =>
                `<option value="${a.id}">${a.category === 'broker' ? '📱' : '🏦'} ${a.institutionName} - ${a.subAccountName} (${a.currency})</option>`
            ).join('');

            document.getElementById('cf-account').innerHTML = allOptionsHtml;
            document.getElementById('filter-cf-account').innerHTML = `<option value="ALL">全部銀行與平台戶口</option>` + allOptionsHtml;
            document.getElementById('fx-from-account').innerHTML = allOptionsHtml;
            document.getElementById('fx-fee-account').innerHTML = allOptionsHtml;
            document.getElementById('fx-to-account').innerHTML = allOptionsHtml;
            if (window.db.accounts.length > 2) {
                document.getElementById('fx-to-account').selectedIndex = 2;
            }

            const codes = Object.keys(window.currencyRegistry);
            const fxFeeCurr = document.getElementById('fx-fee-curr');
            const prev = fxFeeCurr.value || 'HKD';
            fxFeeCurr.innerHTML = codes.map(c => `<option value="${c}">${c}</option>`).join('');
            fxFeeCurr.value = codes.includes(prev) ? prev : 'HKD';

            syncCashflowAccountCurrency();
        }

        function setEntrySubMode(mode) {
            const stdForm = document.getElementById('cashflow-form');
            const fxForm = document.getElementById('fx-transfer-form');
            const stdBtn = document.getElementById('submode-standard-btn');
            const fxBtn = document.getElementById('submode-fx-btn');

            if (mode === 'standard') {
                stdForm.classList.remove('hidden');
                fxForm.classList.add('hidden');
                stdBtn.className = 'py-2 rounded-lg text-xs sm:text-sm font-bold bg-blue-600 text-white transition';
                fxBtn.className = 'py-2 rounded-lg text-xs sm:text-sm font-bold text-terminal-muted hover:text-white transition';
            } else {
                stdForm.classList.add('hidden');
                fxForm.classList.remove('hidden');
                fxBtn.className = 'py-2 rounded-lg text-xs sm:text-sm font-bold bg-emerald-600 text-white transition';
                stdBtn.className = 'py-2 rounded-lg text-xs sm:text-sm font-bold text-terminal-muted hover:text-white transition';
                onFxAccountChange('from');
                onFxAccountChange('to');
            }
        }

        function updateCategoryOptions() {
            const type = document.querySelector('input[name="cf-type"]:checked').value;
            const catSelect = document.getElementById('cf-category');
            const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
            catSelect.innerHTML = list.map(c => `<option value="${c}">${c}</option>`).join('');
        }

        function syncCashflowAccountCurrency() {
            const acc = window.db.accounts.find(a => a.id === document.getElementById('cf-account').value);
            if (acc) document.getElementById('cf-currency-label').textContent = acc.currency;
        }

        function handleAddCashflow(e) {
            e.preventDefault();
            const type = document.querySelector('input[name="cf-type"]:checked').value;
            const accountId = document.getElementById('cf-account').value;
            const acc = window.db.accounts.find(a => a.id === accountId);
            const category = document.getElementById('cf-category').value;
            const date = document.getElementById('cf-date').value;
            const amount = parseFloat(document.getElementById('cf-amount').value);
            const fee = parseFloat(document.getElementById('cf-fee').value) || 0;
            const note = document.getElementById('cf-note').value.trim();

            if (!acc || isNaN(amount) || amount <= 0) return;

            window.db.cashflows.push({
                id: 'cf_' + Date.now(), accountId, type, category, amount, fee,
                feeCurrency: acc.currency, date, note: note || category
            });

            document.getElementById('cf-amount').value = '';
            document.getElementById('cf-fee').value = '0';
            document.getElementById('cf-note').value = '';
            saveDatabase();
            showToast(`已記錄 ${acc.currency} ${amount.toLocaleString()} (${category})`);
        }

        function onFxAccountChange(side) {
            const fromAcc = window.db.accounts.find(a => a.id === document.getElementById('fx-from-account').value);
            const toAcc = window.db.accounts.find(a => a.id === document.getElementById('fx-to-account').value);
            if (fromAcc) {
                document.getElementById('fx-from-curr').textContent = fromAcc.currency;
                if (side === 'from') {
                    document.getElementById('fx-fee-curr').value = fromAcc.currency;
                    document.getElementById('fx-fee-account').value = fromAcc.id;
                }
            }
            if (toAcc) document.getElementById('fx-to-curr').textContent = toAcc.currency;
            autoCalcFxInflow();
        }

        function autoCalcFxInflow() {
            const fromAcc = window.db.accounts.find(a => a.id === document.getElementById('fx-from-account').value);
            const toAcc = window.db.accounts.find(a => a.id === document.getElementById('fx-to-account').value);
            const fromAmt = parseFloat(document.getElementById('fx-from-amount').value);
            if (!fromAcc || !toAcc || isNaN(fromAmt) || fromAmt <= 0) {
                updateImpliedFxLabel();
                return;
            }
            const estInflow = convertCurrency(fromAmt, fromAcc.currency, toAcc.currency);
            if (estInflow !== null) document.getElementById('fx-to-amount').value = estInflow.toFixed(2);
            updateImpliedFxLabel();
        }

        function updateImpliedFxLabel() {
            const fromAcc = window.db.accounts.find(a => a.id === document.getElementById('fx-from-account').value);
            const toAcc = window.db.accounts.find(a => a.id === document.getElementById('fx-to-account').value);
            const fromAmt = parseFloat(document.getElementById('fx-from-amount').value);
            const toAmt = parseFloat(document.getElementById('fx-to-amount').value);
            const label = document.getElementById('fx-implied-rate');
            if (fromAcc && toAcc && fromAmt > 0 && toAmt > 0) {
                label.textContent = `成交匯率: 1 ${toAcc.currency} = ${(fromAmt / toAmt).toFixed(4)} ${fromAcc.currency}`;
            } else {
                label.textContent = '成交匯率: --';
            }
        }

        function handleAddFxTransfer(e) {
            e.preventDefault();
            const fromAccountId = document.getElementById('fx-from-account').value;
            const toAccountId = document.getElementById('fx-to-account').value;
            if (fromAccountId === toAccountId) {
                showToast('轉出與轉入戶口不能相同！', 'error');
                return;
            }
            const fromAcc = window.db.accounts.find(a => a.id === fromAccountId);
            const toAcc = window.db.accounts.find(a => a.id === toAccountId);
            const fromAmount = parseFloat(document.getElementById('fx-from-amount').value);
            const toAmount = parseFloat(document.getElementById('fx-to-amount').value);
            const fee = parseFloat(document.getElementById('fx-fee-amount').value) || 0;
            const feeCurrency = document.getElementById('fx-fee-curr').value;
            const feeAccountId = document.getElementById('fx-fee-account').value;
            const date = document.getElementById('fx-date').value;
            const note = document.getElementById('fx-note').value.trim();

            if (!fromAcc || !toAcc || isNaN(fromAmount) || isNaN(toAmount)) return;

            window.db.cashflows.push({
                id: 'cf_fx_' + Date.now(), type: 'transfer', fromAccountId, fromAmount, fromCurrency: fromAcc.currency,
                toAccountId, toAmount, toCurrency: toAcc.currency, fxRate: +(fromAmount / toAmount).toFixed(4),
                fee, feeCurrency, feeAccountId, date, note: note || `${fromAcc.currency} → ${toAcc.currency} 換匯轉帳`
            });

            document.getElementById('fx-from-amount').value = '';
            document.getElementById('fx-to-amount').value = '';
            document.getElementById('fx-fee-amount').value = '0';
            document.getElementById('fx-note').value = '';
            saveDatabase();
            showToast(`換匯轉帳完成！手續費 ${feeCurrency} ${fee} 已獨立扣除`);
        }

        function deleteCashflow(id) {
            window.db.cashflows = window.db.cashflows.filter(c => c.id !== id);
            saveDatabase();
            showToast('已刪除該筆紀錄並重新計算戶口餘額');
        }

        function renderCashflows() {
            const filterType = document.getElementById('filter-cf-type').value;
            const filterAcc = document.getElementById('filter-cf-account').value;
            const tbody = document.getElementById('cashflow-table-body');

            const filtered = window.db.cashflows
                .filter(cf => {
                    if (filterType !== 'ALL' && cf.type !== filterType) return false;
                    if (filterAcc !== 'ALL') {
                        if (cf.type === 'transfer') return cf.fromAccountId === filterAcc || cf.toAccountId === filterAcc;
                        return cf.accountId === filterAcc;
                    }
                    return true;
                })
                .sort((a, b) => new Date(b.date) - new Date(a.date));

            if (filtered.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-terminal-muted text-xs">尚無符合條件的交易紀錄</td></tr>`;
                return;
            }

            tbody.innerHTML = filtered.map(cf => {
                if (cf.type === 'transfer') {
                    const feeTag = cf.fee > 0
                        ? `<span class="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-mono">手續費: -${cf.feeCurrency} ${cf.fee}</span>`
                        : '';
                    return `
                        <tr class="hover:bg-terminal-hover/60 transition">
                            <td class="py-3 px-2.5 whitespace-nowrap">
                                <div class="font-mono text-xs text-terminal-muted">${cf.date}</div>
                                <span class="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-400 font-semibold">💱 換匯轉帳</span>
                            </td>
                            <td class="py-3 px-2.5 text-xs">
                                <div class="text-rose-300">出: ${getAccountLabel(cf.fromAccountId)}</div>
                                <div class="text-emerald-300 mt-0.5">入: ${getAccountLabel(cf.toAccountId)}</div>
                            </td>
                            <td class="py-3 px-2.5 text-xs text-terminal-muted">
                                <div>${cf.note}</div>
                                <div class="text-[10px] font-mono text-terminal-muted">匯率: ${cf.fxRate}</div>
                                ${feeTag}
                            </td>
                            <td class="py-3 px-2.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                                <div class="text-rose-400">-${cf.fromCurrency} ${cf.fromAmount.toLocaleString()}</div>
                                <div class="text-emerald-400 font-bold">+${cf.toCurrency} ${cf.toAmount.toLocaleString()}</div>
                            </td>
                            <td class="py-3 px-2 text-center"><button onclick="deleteCashflow('${cf.id}')" class="text-xs text-terminal-muted hover:text-rose-400">刪除</button></td>
                        </tr>
                    `;
                }

                const acc = window.db.accounts.find(a => a.id === cf.accountId);
                const curr = acc ? acc.currency : 'HKD';
                const isInc = cf.type === 'income';
                const feeTag = cf.fee > 0
                    ? `<span class="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-mono">費: -${cf.feeCurrency || curr} ${cf.fee}</span>`
                    : '';

                return `
                    <tr class="hover:bg-terminal-hover/60 transition">
                        <td class="py-3 px-2.5 whitespace-nowrap">
                            <div class="font-mono text-xs text-terminal-muted">${cf.date}</div>
                            <span class="text-[10px] px-1.5 py-0.5 rounded ${isInc ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'} font-semibold">${isInc ? '+ 入帳' : '- 支帳'}</span>
                        </td>
                        <td class="py-3 px-2.5 text-xs text-white">${getAccountLabel(cf.accountId)}</td>
                        <td class="py-3 px-2.5 text-xs text-terminal-muted"><span class="text-white font-medium">[${cf.category}]</span> ${cf.note}${feeTag}</td>
                        <td class="py-3 px-2.5 text-right font-mono font-bold text-sm ${isInc ? 'text-terminal-up' : 'text-terminal-down'} tabular-nums whitespace-nowrap">${isInc ? '+' : '-'}${curr} ${cf.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        <td class="py-3 px-2 text-center"><button onclick="deleteCashflow('${cf.id}')" class="text-xs text-terminal-muted hover:text-rose-400">刪除</button></td>
                    </tr>
                `;
            }).join('');
        }

        window.onPageDataUpdated = function() {
            populateCashflowSelectors();
            renderCashflows();
        };

        window.onload = function() {
            const today = getRelativeDate(0);
            document.getElementById('cf-date').value = today;
            document.getElementById('fx-date').value = today;
            updateCategoryOptions();
            renderSharedChrome(window.CURRENT_PAGE_ID);
            window.onPageDataUpdated();
        };
