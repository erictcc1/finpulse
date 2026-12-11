window.CURRENT_PAGE_ID = 'calculator';
        let calcDayBasis = 365;

        function populateCalcAccounts() {
            const sortedBrokersFirst = [...window.db.accounts].sort((a, b) => (a.category === 'broker' ? -1 : 1));
            document.getElementById('calc-account').innerHTML = sortedBrokersFirst.map(a =>
                `<option value="${a.id}">${a.category === 'broker' ? '📱 [平台]' : '🏦 [銀行]'} ${a.institutionName} - ${a.subAccountName} (${a.currency})</option>`
            ).join('');
            applyAccountFeeDefaultToCalc();
        }

        function applyAccountFeeDefaultToCalc() {
            const acc = window.db.accounts.find(a => a.id === document.getElementById('calc-account').value);
            if (!acc) return;
            document.getElementById('calc-curr-label').textContent = acc.currency;
            document.getElementById('calc-fee-curr').textContent = acc.currency;
            const principal = parseFloat(document.getElementById('calc-principal').value) || 0;
            document.getElementById('calc-fees').value = calculateAccountDefaultFee(acc, principal);
            document.getElementById('calc-fee-rule-hint').textContent = (acc.feeRule && (acc.feeRule.flat > 0 || acc.feeRule.pct > 0))
                ? `已套用 ${acc.institutionName} 規則`
                : '該平台無預設手續費';
            runThreeScenarioCalc();
        }

        function setDayCountBasis(basis) {
            calcDayBasis = basis;
            document.getElementById('basis-365').className = basis === 365 ? 'px-2.5 py-1 rounded bg-blue-600 text-white font-bold' : 'px-2.5 py-1 rounded text-terminal-muted hover:text-white';
            document.getElementById('basis-360').className = basis === 360 ? 'px-2.5 py-1 rounded bg-blue-600 text-white font-bold' : 'px-2.5 py-1 rounded text-terminal-muted hover:text-white';
            runThreeScenarioCalc();
        }

        function getCalcSnapshot() {
            const accountId = document.getElementById('calc-account').value;
            const acc = window.db.accounts.find(a => a.id === accountId);
            const currency = acc ? acc.currency : 'USD';
            const title = document.getElementById('calc-title').value.trim() || '未命名試算方案';
            const assetType = document.getElementById('calc-type').value;
            const principal = parseFloat(document.getElementById('calc-principal').value) || 0;
            const fees = parseFloat(document.getElementById('calc-fees').value) || 0;
            const startDate = document.getElementById('calc-start').value;
            const targetDate = document.getElementById('calc-end').value;
            const low = parseFloat(document.getElementById('calc-rate-low').value) || 0;
            const mid = parseFloat(document.getElementById('calc-rate-mid').value) || 0;
            const high = parseFloat(document.getElementById('calc-rate-high').value) || 0;
            const days = Math.max(1, Math.round((new Date(targetDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) || 1);

            const calcScenario = (rate) => {
                const gross = principal * (rate / 100) * (days / calcDayBasis);
                const net = gross - fees;
                const netApy = principal > 0 ? ((net / principal) * (calcDayBasis / days) * 100) : 0;
                return { gross, net, netApy };
            };

            const sLow = calcScenario(low);
            const sMid = calcScenario(mid);
            const sHigh = calcScenario(high);

            return {
                accountId, currency, title, assetType, principal, fees, startDate, targetDate, days, basis: calcDayBasis,
                rates: { low, mid, high },
                results: {
                    grossLow: sLow.gross, netLow: sLow.net, apyLow: sLow.netApy,
                    grossMid: sMid.gross, netMid: sMid.net, apyMid: sMid.netApy,
                    grossHigh: sHigh.gross, netHigh: sHigh.net, apyHigh: sHigh.netApy
                }
            };
        }

        function runThreeScenarioCalc() {
            const snap = getCalcSnapshot();
            const sym = getCurrencySymbol(snap.currency);
            document.getElementById('calc-days-badge').textContent = `(${snap.days} 天)`;

            document.getElementById('res-gross-low').textContent = `${sym}${snap.results.grossLow.toFixed(2)}`;
            document.getElementById('res-net-low').textContent = `${snap.results.netLow >= 0 ? '+' : ''}${sym}${snap.results.netLow.toFixed(2)}`;
            document.getElementById('res-apy-low').textContent = `${snap.results.apyLow.toFixed(2)}%`;

            document.getElementById('res-gross-mid').textContent = `${sym}${snap.results.grossMid.toFixed(2)}`;
            document.getElementById('res-net-mid').textContent = `${snap.results.netMid >= 0 ? '+' : ''}${sym}${snap.results.netMid.toFixed(2)}`;
            document.getElementById('res-apy-mid').textContent = `${snap.results.apyMid.toFixed(2)}%`;

            document.getElementById('res-gross-high').textContent = `${sym}${snap.results.grossHigh.toFixed(2)}`;
            document.getElementById('res-net-high').textContent = `${snap.results.netHigh >= 0 ? '+' : ''}${sym}${snap.results.netHigh.toFixed(2)}`;
            document.getElementById('res-apy-high').textContent = `${snap.results.apyHigh.toFixed(2)}%`;
        }

        function saveCalcDraftToLocal() {
            const snap = getCalcSnapshot();
            const draft = { draftId: 'sim_' + Date.now(), savedDate: getRelativeDate(0), ...snap };
            window.db.simDrafts.unshift(draft);
            saveDatabase();
            showToast(`已暫存至本機 (${draft.savedDate})，零雲端讀寫消耗！`);
        }

        function deleteSimDraft(draftId) {
            window.db.simDrafts = window.db.simDrafts.filter(d => d.draftId !== draftId);
            saveDatabase();
            showToast('已刪除該筆本機試算草稿');
        }

        function promoteDraftToHolding(draft) {
            localStorage.setItem(PROMOTE_DRAFT_KEY, JSON.stringify(draft));
            window.location.href = 'holdings.html';
        }

        function promoteCurrentCalcToHolding() {
            const snap = getCalcSnapshot();
            snap.savedDate = getRelativeDate(0);
            promoteDraftToHolding(snap);
        }

        function renderSimDrafts() {
            const list = document.getElementById('calc-drafts-list');
            document.getElementById('draft-count-badge').textContent = `${window.db.simDrafts.length} 筆`;

            if (window.db.simDrafts.length === 0) {
                list.innerHTML = `<div class="py-10 text-center text-xs text-terminal-muted">尚無本機試算草稿，在左側試算後按「暫存至本機草稿」即可保留帶日期紀錄。</div>`;
                return;
            }

            list.innerHTML = window.db.simDrafts.map(d => {
                const curr = d.currency || 'USD';
                const accLabel = d.accountId ? getAccountLabel(d.accountId) : '未指定平台';
                return `
                    <div class="bg-terminal-bg border border-terminal-border rounded-xl p-3.5 space-y-2">
                        <div class="flex items-start justify-between gap-2">
                            <div>
                                <div class="flex flex-wrap items-center gap-1.5">
                                    <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">試算日: ${d.savedDate}</span>
                                    <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300">${curr}</span>
                                    <span class="text-[10px] font-mono text-terminal-muted">${d.days}天 · ${d.basis}制</span>
                                </div>
                                <h4 class="font-bold text-white text-sm mt-1">${d.title}</h4>
                                <div class="text-[11px] text-terminal-muted">${accLabel}</div>
                            </div>
                            <button onclick="deleteSimDraft('${d.draftId}')" class="text-xs text-terminal-muted hover:text-rose-400">✕</button>
                        </div>

                        <div class="text-xs text-terminal-muted flex justify-between font-mono">
                            <span>本金: ${curr} ${d.principal.toLocaleString()}</span>
                            <span>手續費: ${curr} ${d.fees}</span>
                        </div>

                        <div class="grid grid-cols-3 gap-1.5 text-center font-mono text-xs bg-terminal-card p-2 rounded-lg border border-terminal-border">
                            <div>
                                <div class="text-[10px] text-rose-400">低 (${d.rates.low}%)</div>
                                <div class="font-bold text-rose-400">+${d.results.netLow.toFixed(0)}</div>
                            </div>
                            <div class="border-x border-terminal-border">
                                <div class="text-[10px] text-blue-400">中 (${d.rates.mid}%)</div>
                                <div class="font-bold text-blue-400">+${d.results.netMid.toFixed(0)}</div>
                            </div>
                            <div>
                                <div class="text-[10px] text-emerald-400">高 (${d.rates.high}%)</div>
                                <div class="font-bold text-emerald-400">+${d.results.netHigh.toFixed(0)}</div>
                            </div>
                        </div>

                        <button onclick='promoteDraftToHolding(${JSON.stringify(d).replace(/'/g, "&#39;")})' class="w-full py-1.5 rounded-lg bg-terminal-hover hover:bg-blue-600 text-xs font-medium text-white border border-terminal-border transition">
                            一鍵跳轉並轉為正式持倉 →
                        </button>
                    </div>
                `;
            }).join('');
        }

        window.onPageDataUpdated = function() {
            populateCalcAccounts();
            renderSimDrafts();
        };

        window.onload = function() {
            document.getElementById('calc-start').value = getRelativeDate(0);
            document.getElementById('calc-end').value = getRelativeDate(182);
            renderSharedChrome(window.CURRENT_PAGE_ID);
            window.onPageDataUpdated();
        };
