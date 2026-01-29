window.balance = 0; 
let currentMult = 1.00;
let gameActive = false;
let isWaiting = true;
let crashAt = 0;
let playerCount = 0;

let betStates = {
    1: { hasBet: false, amount: 0, btn: null, label: null, sub: null, isQueued: false, cashedOut: false },
    2: { hasBet: false, amount: 0, btn: null, label: null, sub: null, isQueued: false, cashedOut: false }
};

// --- DOM Elements ---
const banner = document.getElementById('win-banner');
const balanceEl = document.getElementById('user-balance');
const display = document.getElementById('display-mult');
const flewText = document.getElementById('flew-text');
const rocket = document.getElementById('rocket-layer');
const boom = document.getElementById('boom-effect');
const historyContainer = document.getElementById('history-container');
const historyGrid = document.getElementById('history-grid');
const modalOverlay = document.getElementById('history-modal-overlay');
const betsList = document.getElementById('bets-list');
const livePlayersText = document.getElementById('live-players');
const liveAvatars = document.getElementById('live-avatars');

const srvEngine = document.getElementById('sound-engine');
const srvCashout = document.getElementById('sound-cashout');
const srvCrash = document.getElementById('sound-crash');

// --- Side Menu Logic ---
window.toggleMenu = function(show) {
    const menu = document.getElementById('side-menu-overlay');
    if (!menu) return;
    const iframe = menu.querySelector('iframe');
    if (show) {
        menu.style.display = 'flex';
        document.body.style.overflow = 'hidden'; 
        setTimeout(() => { menu.classList.add('active'); }, 10);
    } else {
        menu.classList.remove('active');
        document.body.style.overflow = ''; 
        if (iframe) iframe.src = 'option.html';
        setTimeout(() => { menu.style.display = 'none'; }, 300);
    }
};

// --- New: Provably Fair Modal Logic (Scroll Lock & Blur Fix) ---
window.toggleFairModal = function(show) {
    const fairModal = document.getElementById('fair-modal-overlay');
    if (!fairModal) return;
    if (show) {
        fairModal.style.display = 'flex';
        document.body.style.overflow = 'hidden'; // স্ক্রল লক
    } else {
        fairModal.style.display = 'none';
        document.body.style.overflow = ''; // স্ক্রল আনলক
    }
};

// Iframe থেকে আসা সিগন্যাল শোনার জন্য লিসেনার
window.addEventListener('message', function(event) {
    if (event.data === 'openFairModal') {
        window.toggleMenu(false); // সাইড মেনু বন্ধ করবে
        window.toggleFairModal(true); // ফেয়ার পপ-আপ খুলবে
    } else if (event.data === 'closeFairModal') {
        window.toggleFairModal(false); // পপ-আপ বন্ধ করবে এবং ব্লার সরাবে
    }
});

// --- History Modal Trigger ---
document.getElementById('history-clock-btn').onclick = () => { 
    modalOverlay.style.display = 'block'; 
};
document.getElementById('close-history').onclick = () => { modalOverlay.style.display = 'none'; };

// --- Fake Betting Data ---
let fakeBetsData = [];
let betInterval;
const fakeNames = ["Rahul", "Sadhin", "Ayan", "Sumit", "Zihan", "Karim", "Kabir", "Arif", "Nasir", "Siam", "Abir", "Tanvir", "Mishrat", "Mim", "Riya", "Joy", "Akash", "Bithi", "Noyon", "Sujon", "Hasan", "Rakib", "Tushar", "Munna", "Sabbir", "Fahim", "Naim", "Asif", "Liton"];

// --- Firebase History Saving Logic (Updated with Username & Phone Logic) ---
async function saveBetToFirebase(amount, multiplier, winAmount, status) {
    if (typeof firebase === 'undefined' || !firebase.auth().currentUser) return;
    const user = firebase.auth().currentUser;
    const db = firebase.firestore();
    
    let userPhone = "";
    let username = "";
    
    try {
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (userDoc.exists) {
            const userData = userDoc.data();
            username = userData.username || "Unknown";
            
            // ফোন নম্বর ফরম্যাট ঠিক করা (017... ফরম্যাটে নেওয়া)
            let rawPhone = userData.phone ? String(userData.phone) : "";
            userPhone = rawPhone.startsWith('+88') ? rawPhone.substring(3) : rawPhone;
        }

        // বেট হিস্ট্রি কালেকশনে ডাটা অ্যাড করা
        await db.collection('bet_history').add({
            uid: user.uid,
            username: username,
            phone: userPhone, 
            amount: Number(amount),
            multiplier: Number(multiplier),
            winAmount: Number(winAmount),
            status: status, 
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log("History Saved for:", username || userPhone);
    } catch (e) { console.error("History Save Error:", e); }
}

// --- Initial Setup ---
function setupRefs() {
    betStates[1].btn = document.getElementById('bet-btn-1');
    betStates[1].label = document.getElementById('btn-label-1');
    betStates[1].sub = document.getElementById('btn-sub-1');
    betStates[2].btn = document.getElementById('bet-btn-2');
    betStates[2].label = document.getElementById('btn-label-2');
    betStates[2].sub = document.getElementById('btn-sub-2');
}

function switchTab(id, type) {
    const box = document.getElementById('box-' + id);
    const tabs = box.querySelectorAll('.tab');
    const autoPanel = document.getElementById('auto-panel-' + id);
    tabs.forEach(t => t.classList.remove('active'));
    if (type === 'bet') { tabs[0].classList.add('active'); autoPanel.style.display = 'none'; } 
    else { tabs[1].classList.add('active'); autoPanel.style.display = 'flex'; }
}

function getColorClass(val) {
    if(val < 2.0) return 'blue';
    if(val < 10.0) return 'purple';
    return 'pink';
}

function generateInitialHistory() {
    for (let i = 0; i < 20; i++) {
        let randomVal = (Math.random() * 3.5 + 1.05).toFixed(2);
        let color = getColorClass(parseFloat(randomVal));
        historyContainer.insertAdjacentHTML('beforeend', `<span class="multiplier ${color}">${randomVal}x</span>`);
        historyGrid.insertAdjacentHTML('beforeend', `<div class="grid-item ${color}">${randomVal}x</div>`);
    }
}

// --- Live Betting Simulation ---
function startFakeBetting() {
    betsList.innerHTML = ''; fakeBetsData = []; playerCount = 0; livePlayersText.innerText = "0";
    let totalToGenerate = Math.floor(Math.random() * 51) + 200; 
    betInterval = setInterval(() => {
        if (playerCount >= totalToGenerate) { clearInterval(betInterval); return; }
        addSingleFakeBet(); playerCount++;
        livePlayersText.innerText = playerCount.toLocaleString();
    }, 30); 
}

function addSingleFakeBet() {
    let name = fakeNames[Math.floor(Math.random() * fakeNames.length)];
    let avatar = `https://i.pravatar.cc/100?u=${Math.floor(Math.random()*100)}`;
    let amt = (Math.floor(Math.random() * 100) + 10) * 10;
    let targetMult = (Math.random() * 5 + 1.1).toFixed(2);
    let div = document.createElement('div');
    div.className = 'bet-item';
    div.innerHTML = `<img src="${avatar}"><span class="user">${name.toLowerCase()}***</span><span class="amt">${amt.toFixed(2)}</span><div class="result-box"><span class="mult">${targetMult}x</span><span class="win-amt">${(amt * targetMult).toFixed(2)}</span></div>`;
    betsList.prepend(div); fakeBetsData.push({ targetMult, cashed: false, element: div });
}

// --- Bet Interaction Functions ---
function updateVal(id, change, betId) {
    if(betStates[betId].hasBet || betStates[betId].isQueued) return;
    let el = document.getElementById(id);
    let val = Math.max(10, parseFloat(el.value) + change);
    el.value = val.toFixed(2);
    betStates[betId].sub.innerText = val.toFixed(2) + " BDT";
}

function setBet(id, val, betId) {
    if(betStates[betId].hasBet || betStates[betId].isQueued) return;
    document.getElementById(id).value = val.toFixed(2);
    betStates[betId].sub.innerText = val.toFixed(2) + " BDT";
}

function manualInput(betId) {
    if(betStates[betId].hasBet || betStates[betId].isQueued) return;
    let val = document.getElementById('v' + betId).value;
    betStates[betId].sub.innerText = (val ? parseFloat(val).toFixed(2) : "0.00") + " BDT";
}

// --- Core Game Functions ---
function performCashOut(betId) {
    let state = betStates[betId];
    if (!state.hasBet || state.cashedOut || !gameActive) return;

    state.cashedOut = true; 
    let finalMult = currentMult.toFixed(2);
    let win = state.amount * finalMult; 
    
    window.balance += win; 
    if(window.updateFirebaseBalance) window.updateFirebaseBalance(window.balance);
    balanceEl.innerText = window.balance.toFixed(2) + " BDT";
    srvCashout.cloneNode().play();
    
    banner.innerHTML = `You cashed out at ${finalMult}x! Win: ${win.toFixed(2)} BDT`;
    banner.style.display = 'block'; 
    setTimeout(() => { banner.style.display = 'none'; }, 3000);
    
    saveBetToFirebase(state.amount, finalMult, win.toFixed(2), 'win');

    state.label.innerText = "CASH OUT";
    state.btn.style.opacity = "0.7";
    state.btn.style.pointerEvents = "none";

    setTimeout(() => {
        state.hasBet = false; 
        state.btn.classList.remove('cashout'); 
        state.label.innerText = "Bet";
        state.btn.style.opacity = "1";
        state.btn.style.pointerEvents = "auto";
        state.sub.innerText = state.amount.toFixed(2) + " BDT";
    }, 1000); 
}

async function handleBet(betId) {
    let state = betStates[betId];
    let amount = parseFloat(document.getElementById('v' + betId).value);
    
    if (!state.hasBet && !state.isQueued) {
        if (window.balance < amount) {
            let originalBg = state.btn.style.background;
            let originalLabel = state.label.innerText;
            state.btn.style.background = "#ff0000"; 
            state.label.innerText = "Low Balance"; 
            setTimeout(() => { state.btn.style.background = originalBg; state.label.innerText = originalLabel; }, 2000);
            return; 
        }
        window.balance -= amount; state.amount = amount;
        if(window.updateFirebaseBalance) window.updateFirebaseBalance(window.balance);
        balanceEl.innerText = window.balance.toFixed(2) + " BDT";
        state.btn.classList.add('waiting'); state.label.innerText = "CANCEL";
        if (isWaiting) state.hasBet = true; else state.isQueued = true;
    } 
    else if (state.isQueued || (state.hasBet && isWaiting)) {
        window.balance += state.amount; state.hasBet = false; state.isQueued = false;
        if(window.updateFirebaseBalance) window.updateFirebaseBalance(window.balance);
        balanceEl.innerText = window.balance.toFixed(2) + " BDT";
        state.btn.classList.remove('waiting'); state.label.innerText = "Bet";
    }
    else if (state.hasBet && gameActive) { performCashOut(betId); }
}

function initGame() {
    isWaiting = false; currentMult = 1.00; 
    if (window.firebaseCrashVal) { crashAt = parseFloat(window.firebaseCrashVal).toFixed(2); window.resetFirebaseVal(); } 
    gameActive = true; 
    flewText.style.display = 'none'; boom.style.display = 'none';
    display.style.color = 'white'; display.classList.remove('waiting-mode');
    rocket.style.display = 'block';
    rocket.style.animation = 'flyToRight 4s forwards linear';
    srvEngine.volume = 0.2; srvEngine.play();
    for(let id in betStates) {
        betStates[id].cashedOut = false;
        if (betStates[id].isQueued) { betStates[id].hasBet = true; betStates[id].isQueued = false; }
        if(betStates[id].hasBet) { 
            betStates[id].btn.classList.remove('waiting'); 
            betStates[id].btn.classList.add('cashout'); 
            betStates[id].label.innerText = "CASH OUT"; 
        }
    }
    runMultiplier();
}

function runMultiplier() {
    const interval = setInterval(() => {
        if (!gameActive) { clearInterval(interval); return; }
        if (currentMult >= crashAt) { 
            gameActive = false; 
            handleCrash(); 
            clearInterval(interval); 
        }
        else {
            currentMult += (currentMult < 2.0) ? 0.01 : (0.005 + (currentMult * 0.005));
            display.innerText = currentMult.toFixed(2) + "x";
            for(let id in betStates) {
                if (betStates[id].hasBet && !betStates[id].cashedOut) {
                    const isAutoEnabled = document.getElementById('auto-cash-toggle-' + id).checked;
                    const autoValue = parseFloat(document.getElementById('auto-cash-val-' + id).value);
                    if (isAutoEnabled && currentMult >= autoValue) { performCashOut(id); } 
                    else { betStates[id].sub.innerText = (betStates[id].amount * currentMult).toFixed(2) + " BDT"; }
                }
            }
            fakeBetsData.forEach(b => { if(!b.cashed && currentMult >= b.targetMult) { b.cashed = true; b.element.classList.add('cashed-out'); } });
        }
    }, 60);
}

function handleCrash() {
    display.style.color = '#e11d48'; display.innerText = currentMult.toFixed(2) + "x";
    flewText.style.display = 'block'; rocket.style.display = 'none'; boom.style.display = 'block';
    srvCrash.play(); srvEngine.pause(); srvEngine.currentTime = 0;
    const colorClass = getColorClass(currentMult);
    historyContainer.insertAdjacentHTML('afterbegin', `<span class="multiplier ${colorClass}">${currentMult.toFixed(2)}x</span>`);
    if (historyContainer.children.length > 48) historyContainer.removeChild(historyContainer.lastChild);
    
    for(let id in betStates) { 
        if (betStates[id].hasBet && !betStates[id].cashedOut) {
            saveBetToFirebase(betStates[id].amount, currentMult.toFixed(2), 0, 'loss');
        }
        if (!betStates[id].isQueued) { 
            betStates[id].hasBet = false; 
            betStates[id].btn.classList.remove('cashout', 'waiting'); 
            betStates[id].label.innerText = "Bet"; 
        } 
    }
    setTimeout(() => { startWaiting(); }, 4500);
}

function startWaiting() {
    isWaiting = true; let countdown = 8; display.classList.add('waiting-mode');
    clearInterval(betInterval); startFakeBetting(); 
    crashAt = (Math.random() < 0.2) ? 1.00 : (Math.random() * 3 + 1.01).toFixed(2);
    const countdownTimer = setInterval(() => {
        if(countdown <= 0) { clearInterval(countdownTimer); initGame(); }
        else { display.innerText = "NEXT ROUND IN " + countdown + "s"; countdown--; }
    }, 1000);
}

window.onload = () => { 
    setupRefs(); 
    generateInitialHistory(); 
    startWaiting(); 
};

// --- Fullscreen Logic on Touch ---
document.addEventListener('touchstart', function() {
    const doc = window.document;
    const docEl = doc.documentElement;

    const requestFullScreen = docEl.requestFullscreen || docEl.mozRequestFullScreen || docEl.webkitRequestFullScreen || docEl.msRequestFullscreen;

    if (!doc.fullscreenElement && !doc.mozFullScreenElement && !doc.webkitFullscreenElement && !doc.msFullscreenElement) {
        requestFullScreen.call(docEl);
    }
}, { passive: true });
