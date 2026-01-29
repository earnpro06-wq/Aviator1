// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyBMa1nuYGXgMufzJmTPuAlWmKsKrv0e8T8",
    authDomain: "bet-baji-vip.firebaseapp.com",
    projectId: "bet-baji-vip",
    databaseURL: "https://bet-baji-vip-default-rtdb.firebaseio.com",
    storageBucket: "bet-baji-vip.firebasestorage.app",
    messagingSenderId: "763565912138",
    appId: "1:763565912138:web:3d5d3f7c9db3817bc1b6b3"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.firestore();

// --- ইউজারের ফোন নাম্বার দেখানোর লজিক ---
auth.onAuthStateChanged((user) => {
    if (user) {
        // ১. যদি ইউজার সরাসরি ফায়ারবেস ফোন অথ দিয়ে লগইন করে
        let userPhone = user.phoneNumber;

        // ২. যদি ফোন নাম্বার না পাওয়া যায়, তবে ডাটাবেস (Firestore) থেকে খোঁজা হবে
        if (!userPhone) {
            db.collection("users").doc(user.uid).get().then((doc) => {
                if (doc.exists && doc.data().phone) {
                    document.querySelector('.phone').innerText = doc.data().phone;
                } else {
                    document.querySelector('.phone').innerText = "User Verified";
                }
            }).catch((error) => {
                console.log("Error getting document:", error);
            });
        } else {
            document.querySelector('.phone').innerText = userPhone;
        }
    } else {
        // ইউজার লগইন না থাকলে (যদিও আপনার ক্ষেত্রে এটি হবে না)
        document.querySelector('.phone').innerText = "Not Logged In";
    }
});

// --- My Bet History বাটন ক্লিক লজিক ---
const historyBtn = document.querySelector('.menu-item i.fa-history')?.parentElement;
if (historyBtn) {
    historyBtn.style.cursor = 'pointer';
    historyBtn.onclick = () => {
        window.location.href = 'my-history.html';
    };
}

// --- Provably Fair Settings বাটন ক্লিক লজিক ---
// এটি ক্লিক করলে index.html কে মেসেজ পাঠাবে মাঝখানের পপ-আপ খোলার জন্য
const fairBtn = document.querySelector('.menu-item i.fa-shield-alt')?.parentElement;
if (fairBtn) {
    fairBtn.style.cursor = 'pointer';
    fairBtn.onclick = () => {
        // সরাসরি লিঙ্ক পরিবর্তন না করে প্যারেন্ট উইন্ডোকে মেসেজ পাঠানো হচ্ছে
        window.parent.postMessage('openFairModal', '*');
    };
}

// Logic for Toggles (Sound, Music, Animation)
document.getElementById('sound-toggle').addEventListener('change', (e) => {
    console.log("Sound:", e.target.checked);
});

document.getElementById('music-toggle').addEventListener('change', (e) => {
    console.log("Music:", e.target.checked);
});

document.getElementById('anim-toggle').addEventListener('change', (e) => {
    console.log("Animation:", e.target.checked);
});