import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, onValue, set, update } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
// এখানে collection এবং addDoc যোগ করা হয়েছে হিস্ট্রি সেভ করার জন্য
import { getFirestore, doc, onSnapshot, updateDoc, collection, addDoc, serverTimestamp, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBMa1nuYGXgMufzJmTPuAlWmKsKrv0e8T8",
    authDomain: "bet-baji-vip.firebaseapp.com",
    projectId: "bet-baji-vip",
    databaseURL: "https://bet-baji-vip-default-rtdb.firebaseio.com",
    storageBucket: "bet-baji-vip.firebasestorage.app",
    messagingSenderId: "763565912138",
    appId: "1:763565912138:web:3d5d3f7c9db3817bc1b6b3"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);      
const fs = getFirestore(app);     
const auth = getAuth(app);

const crashRef = ref(db, 'admin_next_x');
const manualCrashRef = ref(db, 'admin_controls/manual_crash');
const liveSyncRef = ref(db, 'live_game/current_x');
const adminSettingsRef = ref(db, 'admin_settings');

// --- Auth State & Balance Sync ---
onAuthStateChanged(auth, (user) => {
    if (!user) {
        window.location.href = "login.html";
    } else {
        document.body.style.display = "flex";
        const userRef = doc(fs, "users", user.uid);
        onSnapshot(userRef, (snapshot) => {
            if (snapshot.exists()) {
                const data = snapshot.data();
                window.balance = parseFloat(data.balance || 0);
                const balanceDisplay = document.getElementById('user-balance');
                if (balanceDisplay) balanceDisplay.innerText = window.balance.toFixed(2) + " BDT";
            }
        });
    }
});

// --- Admin Controls ---
window.adminControls = { manualCrash: false, antiCashout: false };
onValue(manualCrashRef, (snap) => { window.adminControls.manualCrash = snap.val(); });
onValue(adminSettingsRef, (snap) => { const d = snap.val(); if(d) window.adminControls.antiCashout = d.anti_cashout; });

window.firebaseCrashVal = null;
onValue(crashRef, (snapshot) => { window.firebaseCrashVal = snapshot.val(); });

// --- Helper Functions ---
window.resetFirebaseVal = () => { set(crashRef, null); };
window.syncLiveX = (val) => { set(liveSyncRef, val); };
window.resetManualCrash = () => { set(manualCrashRef, false); };

// ব্যালেন্স আপডেট করার ফাংশন
window.updateFirebaseBalance = async (newBalance) => {
    if (auth.currentUser) {
        const userRef = doc(fs, "users", auth.currentUser.uid);
        try { 
            await updateDoc(userRef, { balance: parseFloat(newBalance).toFixed(2) }); 
        } catch (error) { 
            console.error("Balance update failed:", error); 
        }
    }
};

// বেট হিস্ট্রি সেভ করার ফাংশন (যা Aviator.js থেকে কল হয়)
window.saveBetToFirebase = async (amount, multiplier, winAmount, status) => {
    if (!auth.currentUser) return;
    
    try {
        const userUid = auth.currentUser.uid;
        const userDocRef = doc(fs, "users", userUid);
        const userSnap = await getDoc(userDocRef);
        
        let username = "Unknown";
        let phone = "";

        if (userSnap.exists()) {
            const userData = userSnap.data();
            username = userData.username || "Unknown";
            phone = userData.phone || "";
        }

        await addDoc(collection(fs, "bet_history"), {
            uid: userUid,
            username: username,
            phone: phone,
            amount: Number(amount),
            multiplier: Number(multiplier),
            winAmount: Number(winAmount),
            status: status,
            timestamp: serverTimestamp()
        });
        console.log("Bet history saved successfully!");
    } catch (e) {
        console.error("Error saving bet history:", e);
    }
};
