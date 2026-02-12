// script for money app
// 달력, 입력, 저장, 수정, IndexedDB 등 모든 기능 포함

document.addEventListener('DOMContentLoaded', () => {
    // 날짜 입력란은 무조건 공란
    const dateInput = document.getElementById('input-date');
    dateInput.value = "";
    const today = new Date();
    const getMMDD = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;

    document.getElementById('input-desc').setAttribute('inputmode', 'text');
    const amountInput = document.getElementById('input-amount');
    amountInput.setAttribute('maxlength', '11');
    amountInput.addEventListener('input', (e) => {
        let v = e.target.value.replace(/[^\d]/g, '');
        if (v.length > 9) v = v.substr(0,9);
        if (!v) v = '';
        else v = Number(v).toLocaleString();
        amountInput.value = v;
    });

    // 달력 모달 및 오늘 디폴트: 클릭 시 달력을 오늘 날짜 기준으로 오픈
    const calendarModal = document.getElementById('calendar-modal');
    function renderCalendar(selectedDate = null, month = null, year = null) {
        const d = selectedDate ? new Date(year, month, selectedDate) : new Date(year, month, 1);
        month = month === null ? d.getMonth() : month;
        year = year === null ? d.getFullYear() : year;
        const current = new Date();
        let html = '<div class="calendar"><div class="calendar-header">';
        html += `<span>${year}.${String(month + 1).padStart(2, '0')}</span>`;
        html += '<span style="cursor:pointer; color:#666; font-size:17px; font-weight:bold; float:right;" id="calendar-close">×</span></div>';
        html += '<div class="calendar-weekdays"><span>일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div><div class="calendar-days">';
        let fd = new Date(year, month, 1).getDay();
        let lastDate = new Date(year, month+1, 0).getDate();
        let todayStr = getMMDD(current);
        for (let i=0; i<fd; i++) {
            html += `<div class="calendar-days not-this-month"></div>`;
        }
        for (let d1=1; d1<=lastDate; d1++) {
            const mmdd = `${String(month+1).padStart(2, '0')}/${String(d1).padStart(2, '0')}`;
            let cls = [];
            if (selectedDate && d1 === selectedDate) cls.push('selected');
            if (mmdd === todayStr && year === current.getFullYear() && month === current.getMonth()) cls.push('today');
            html += `<div class="calendar-days ${cls.join(' ')}" data-date="${mmdd}" data-value="${d1}">${d1}</div>`;
        }
        html += '</div></div>';
        calendarModal.innerHTML = html;
        calendarModal.style.display = 'flex';
        document.getElementById('calendar-close').onclick = () => (calendarModal.style.display = 'none');
        document.querySelectorAll('.calendar-days[data-date]').forEach(cell => {
            cell.onclick = function() {
                dateInput.value = this.dataset.date;
                calendarModal.style.display = 'none';
            }
        });
    }
    dateInput.addEventListener('click', () => {
        // 항상 오늘을 기본선택값으로 달력 오픈
        const t = new Date();
        renderCalendar(t.getDate(), t.getMonth(), t.getFullYear());
    });

    const typeInput = document.getElementById('input-type');
    const descInput = document.getElementById('input-desc');
    const saveBtn = document.getElementById('save-btn');
    const historyList = document.getElementById('history-list');

    const DB_NAME = 'moneybook';
    const DB_VER = 1;
    let db = null;
    let currentKey = '';
    let currentMode = "auto"; // auto=오늘월강제, manual=불러오기상태(과거월)
    function getCurrentMonthKey(dt = (new Date())) {
        return dt.getFullYear() + '_' + String(dt.getMonth() + 1).padStart(2, '0');
    }
    let bookData = [];
    function renderHistory() {
        const sorted = bookData.slice().sort((a, b) => {
            if (a.date === b.date) return b.idx - a.idx;
            return a.date < b.date ? 1 : -1;
        });
        let html = '';
        sorted.forEach(row => {
            html += `<div class="history-row" data-idx="${row.idx}">
    <input type="text" value="${row.date}" class="his-date" readonly />
    <input type="text" value="${row.type==='income' ? '수입' : '지출'}" class="his-type" readonly />
    <input type="text" value="${row.desc}" class="his-desc" readonly />
    <input type="text" value="${Number(row.amount).toLocaleString()}" class="his-amount" readonly />
    <button class="edit-btn his-btn">수정</button>
</div>`;
        });
        historyList.innerHTML = html;
        renderSummary();
        document.querySelectorAll('.edit-btn').forEach(btn => {
            btn.onclick = function() {
                let rowDiv = btn.parentElement;
                let idx = Number(rowDiv.dataset.idx);
                if (btn.textContent === '수정') {
                    let row = bookData.find(r => r.idx === idx);
                    rowDiv.innerHTML = `
                        <input type="text" value="${row.date}" class="edit-date" readonly />
<select class="edit-type">
    <option value="income"${row.type==="income"?" selected":''}>수입</option>
    <option value="expense"${row.type==="expense"?" selected":''}>지출</option>
</select>
<input type="text" value="${row.desc}" class="edit-desc"/>
<input type="text" value="${Number(row.amount).toLocaleString()}" class="edit-amount" maxlength="11"/>
<button class="edit-btn his-btn">저장</button>
                    `;
                    rowDiv.querySelector('.edit-amount').addEventListener('input', (e)=> {
                        let v = e.target.value.replace(/[^\d]/g, '');
                        e.target.value = v ? Number(v).toLocaleString() : '';
                    });
                    rowDiv.querySelector('.edit-btn').onclick = function() {
                        let desc = rowDiv.querySelector('.edit-desc').value.trim();
                        if (!desc) {
                            bookData = bookData.filter(r => r.idx !== idx);
                            renderHistory();
                        } else {
                            row.desc = desc;
                            row.type = rowDiv.querySelector('.edit-type').value;
                            row.amount = rowDiv.querySelector('.edit-amount').value.replace(/,/g,'');
                            renderHistory();
                        }
                    }
                }
            }
        });
    }
    function renderSummary() {
        let income = 0, expense = 0;
        bookData.forEach(row => {
            if (row.type === 'income') income += Number(row.amount);
            else expense += Number(row.amount);
        });
        document.getElementById('total-income').innerText = income.toLocaleString();
        document.getElementById('total-expense').innerText = expense.toLocaleString();
        document.getElementById('total-balance').innerText = (income - expense).toLocaleString();
    }

    let rowIdx = 1;
    saveBtn.onclick = function() {
        try {
            const date = dateInput.value;
            const type = typeInput.value;
            const desc = descInput.value.trim();
            const amt = amountInput.value.replace(/,/g, '');
            if (!date || !desc || !amt) {
                alert('일자, 내역, 금액을 모두 입력하세요');
                return;
            }
            bookData.push({ date, type, desc, amount: amt, idx: rowIdx++ });
            descInput.value = '';
            amountInput.value = '';
            renderHistory();
        } catch(e) {
            alert('입력 행 추가 오류: ' + e);
        }
    };

    function openDB(fn) {
        try {
            if (db) return fn();
            const req = window.indexedDB.open(DB_NAME, DB_VER);
            req.onupgradeneeded = function(e) {
                db = e.target.result;
                if (!db.objectStoreNames.contains('book')) {
                    db.createObjectStore('book');
                }
            };
            req.onsuccess = function(e) {
                db = e.target.result;
                if (!db.objectStoreNames.contains('book')) {
                    db.close();
                    indexedDB.deleteDatabase(DB_NAME);
                    alert('데이터베이스 구조가 깨져 초기화합니다. 창을 새로고침 해주세요!');
                    location.reload();
                    return;
                }
                fn();
            };
            req.onerror = function(event) {
                alert('IndexedDB 열기 실패! 오류코드: ' + event.target.errorCode);
                console.error('IndexedDB 열기 실패:', event);
            };
        } catch(e) {
            alert('IndexedDB openDB 함수 오류: ' + e);
        }
    }
    function saveMonth(key, data, cb) {
        openDB(() => {
            try {
                const tx = db.transaction('book', 'readwrite');
                tx.onerror = function(e) {
                    alert('저장 트랜잭션 오류: ' + e.target.errorCode);
                    console.error('IndexedDB 저장 에러:', e);
                };
                const store = tx.objectStore('book');
                store.put(data, key);
                tx.oncomplete = () => cb && cb();
            } catch(e) {
                alert('saveMonth 함수 오류: ' + e);
            }
        });
    }
    function loadMonth(key, cb) {
        openDB(() => {
            try {
                const tx = db.transaction('book', 'readonly');
                tx.onerror = function(e) {
                    alert('불러오기 트랜잭션 오류: ' + e.target.errorCode);
                    console.error('IndexedDB 불러오기 에러:', e);
                };
                const store = tx.objectStore('book');
                const req = store.get(key);
                req.onsuccess = function() {
                    cb(req.result || []);
                }
            } catch(e) {
                alert('loadMonth 함수 오류: ' + e);
            }
        });
    }

    const loadBtn = document.getElementById('load-btn');
    const fileSaveBtn = document.getElementById('file-save-btn');
    function getAllMonthKeys(cb) {
        openDB(() => {
            try {
                const tx = db.transaction('book', 'readonly');
                tx.onerror = function(e) {
                    alert('목록 트랜잭션 오류: ' + e.target.errorCode);
                    console.error('IndexedDB 목록 에러:', e);
                };
                const store = tx.objectStore('book');
                const keysReq = store.getAllKeys();
                keysReq.onsuccess = function() {
                    cb(keysReq.result.map(k=>String(k)));
                };
            } catch(e) {
                alert('getAllMonthKeys 함수 오류: ' + e);
            }
        });
    }
    const fileListModal = document.getElementById('file-list-modal');
    loadBtn.onclick = function() {
        try {
            getAllMonthKeys((keys) => {
                if (!keys.length) {
                    alert('저장된 데이터가 없습니다');
                    return;
                }
                let html = '<div class="file-list-box">'
                    + '<h3>저장된 월 선택</h3>'
                    + '<ul>' + keys.sort((a,b)=>b.localeCompare(a)).map(k => `<li><button class="file-select-btn" data-key="${k}">${k}</button></li>`).join('') + '</ul>'
                    + '<button class="file-list-cancel">취소</button>'
                    + '</div>';
                fileListModal.innerHTML = html;
                fileListModal.style.display = 'flex';
                fileListModal.querySelectorAll('.file-select-btn').forEach(btn => {
                    btn.onclick = function() {
                        let key = btn.dataset.key;
                        loadMonth(key, d => {
                            if (Array.isArray(d)) {
                                bookData = d;
                                rowIdx = Math.max(...bookData.map(r=>r.idx),0)+1;
                                renderHistory();
                                currentKey = key;
                                currentMode = "manual";
                            }
                            fileListModal.style.display = 'none';
                        });
                    };
                });
                fileListModal.querySelector('.file-list-cancel').onclick = function() {
                    fileListModal.style.display = 'none';
                };
            });
        } catch(e) {
            alert('불러오기 목록함수 오류: '+e);
        }
    };
    fileSaveBtn.onclick = function() {
        try {
            if (!currentKey) currentKey = getCurrentMonthKey();
            saveMonth(currentKey, bookData, () => {
                alert(currentKey+' 파일 저장되었습니다.');
            });
        } catch(e) {
            alert('저장시 함수 오류: '+e);
        }
    }

    // 앱 최초 실행시만 오늘 월 자동로드
    function autoLoad() {
        currentKey = getCurrentMonthKey();
        currentMode = "auto";
        loadMonth(currentKey, d => {
            if (Array.isArray(d)) {
                bookData = d;
                rowIdx = Math.max(...bookData.map(r=>r.idx),0)+1;
            } else {
                bookData = [];
                rowIdx = 1;
            }
            renderHistory();
        });
    }
    // 매월 1일 새달 진입시 자동초기화, manual(과거월) 상태라면 유지
    function checkNewMonth() {
        if (currentMode !== "auto") return;
        const nowKey = getCurrentMonthKey();
        if (currentKey !== nowKey) {
            currentKey = nowKey;
            bookData = [];
            rowIdx = 1;
            renderHistory();
        }
    }
    setInterval(checkNewMonth, 2000);
    autoLoad();
});
