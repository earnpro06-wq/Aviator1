 // --- Firebase SDK Configuration ---
const firebaseConfig = {
    apiKey: "AIzaSyBMa1nuYGXgMufzJmTPuAlWmKsKrv0e8T8",
    authDomain: "bet-baji-vip.firebaseapp.com",
    projectId: "bet-baji-vip",
    databaseURL: "https://bet-baji-vip-default-rtdb.firebaseio.com",
    storageBucket: "bet-baji-vip.firebasestorage.app",
    messagingSenderId: "763565912138",
    appId: "1:763565912138:web:3d5d3f7c9db3817bc1b6b3"
};

// ফায়ারবেস ইনিশিয়ালাইজেশন
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const container = document.getElementById('history-content');

// মাল্টিপ্লায়ারের ওপর ভিত্তি করে কালার ক্লাস নির্ধারণ
function getColorClass(val) {
    const num = parseFloat(val);
    // ১.০০x থেকে ১.৯৯x পর্যন্ত নীল (mult-blue)
    if (num < 2.0) return 'mult-blue';
    // ২.০০x থেকে ৯.৯৯x পর্যন্ত বেগুনি (mult-purple)
    if (num < 10.0) return 'mult-purple';
    // ১০.০০x বা তার বেশি হলে গোলাপি (mult-pink)
    return 'mult-pink';
}

// তারিখ ও সময় ফরম্যাট করা
function formatDateTime(ts) {
    if (!ts || typeof ts.toDate !== 'function') return { time: "00:00", date: "00-00-00" };
    const d = ts.toDate();
    const time = d.getHours().toString().padStart(2, '0') + ":" + d.getMinutes().toString().padStart(2, '0');
    const date = d.getDate().toString().padStart(2, '0') + "-" + (d.getMonth() + 1).toString().padStart(2, '0') + "-" + d.getFullYear().toString().slice(-2);
    return { time, date };
}

// হিস্ট্রি লিসেনার শুরু করা
function initHistoryListener() {
    firebase.auth().onAuthStateChanged(async (user) => {
        if (user) {
            const db = firebase.firestore();
            let targetUsername = "";
            let userPhone = "";

            try {
                // ১. Firestore থেকে ইউজারের প্রোফাইল সংগ্রহ
                const userDoc = await db.collection('users').doc(user.uid).get();
                
                if (userDoc.exists) {
                    const userData = userDoc.data();
                    // ইউজারনেম দিয়ে খোঁজার চেষ্টা (সবচেয়ে নির্ভুল)
                    targetUsername = userData.username || "";
                    
                    // ফোন নম্বর ফরম্যাট ঠিক করা (ব্যাকআপ হিসেবে)
                    let rawPhone = userData.phone ? String(userData.phone) : "";
                    if (rawPhone.startsWith('+88')) {
                        userPhone = rawPhone.substring(3);
                    } else {
                        userPhone = rawPhone;
                    }
                }
            } catch (err) {
                console.log("Profile fetch error:", err);
            }

            // যদি কোনো আইডেন্টিফায়ার না পাওয়া যায়
            if (!targetUsername && !userPhone) {
                container.innerHTML = '<div id="status-msg">Profile data missing.</div>';
                return;
            }

            // ২. রিয়েল-টাইম ডেটা লিসেনার
            // প্রথমে Username দিয়ে খোঁজা হবে, না থাকলে Phone দিয়ে
            let query = db.collection('bet_history');
            
            if (targetUsername) {
                query = query.where('username', '==', targetUsername);
            } else {
                query = query.where('phone', '==', userPhone);
            }

            query.onSnapshot((snapshot) => {
                if (snapshot.empty) {
                    container.innerHTML = '<div id="status-msg">No bet history found.</div>';
                    return;
                }

                container.innerHTML = ""; 
                
                // সর্টিং: লেটেস্ট ডাটা উপরে
                const sortedDocs = snapshot.docs.sort((a, b) => {
                    const tsA = a.data().timestamp ? a.data().timestamp.toMillis() : 0;
                    const tsB = b.data().timestamp ? b.data().timestamp.toMillis() : 0;
                    return tsB - tsA; 
                });

                // লিমিট ১০০ করা হয়েছে
                sortedDocs.slice(0, 100).forEach((doc) => {
                    const data = doc.data();
                    const { time, date } = formatDateTime(data.timestamp);
                    const colorClass = getColorClass(data.multiplier);

                    const rowHTML = `
                        <div class="bet-row ${data.status === 'win' ? 'win' : ''}">
                            <div class="date-time">
                                <div class="time-text">${time}</div>
                                <div class="date-text" style="font-size:10px; opacity:0.6;">${date}</div>
                            </div>
                            <div class="bet-amt">${parseFloat(data.amount || 0).toFixed(2)} ৳</div>
                            <div class="multiplier">
                                <span class="mult-tag ${colorClass}" style="padding:2px 8px; border-radius:10px; color:white; font-weight:bold;">${parseFloat(data.multiplier || 0).toFixed(2)}x</span>
                            </div>
                            <div class="cashout-amt" style="color:#28a745; font-weight:bold;">${data.status === 'win' ? parseFloat(data.winAmount || 0).toFixed(2) + ' ৳' : ''}</div>
                            <div class="status-icons">
                                <i class="fas fa-shield-halved" style="color: #28a745; font-size: 10px;"></i>
                            </div>
                        </div>
                    `;
                    container.insertAdjacentHTML('beforeend', rowHTML);
                });
            }, (error) => {
                console.error("Firestore Error:", error);
                container.innerHTML = '<div id="status-msg">Error loading data.</div>';
            });
        } else {
            container.innerHTML = '<div id="status-msg">Please login to view history.</div>';
        }
    });
}

window.onload = () => {
    if (typeof firebase !== 'undefined') {
        initHistoryListener();
    }
};
