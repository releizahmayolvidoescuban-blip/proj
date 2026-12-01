// Login/sign-up now talk to the PHP + MySQL backend (api/auth.php).
const msg = document.getElementById('auth-message');
const showMessage = (text, ok = false) => { if (msg) { msg.textContent = text; msg.style.color = ok ? '#2F6B55' : '#a33b3b'; } };

async function authPost(action, data) {
    let res, json;
    try { res = await fetch('api/auth.php?action=' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); }
    catch { throw new Error('Cannot reach the server. Start Apache + MySQL in XAMPP and open http://localhost/EQUIPMENT/'); }
    try { json = await res.json(); } catch { throw new Error('The server sent an unexpected response. Check that PHP is running.'); }
    if (!res.ok) throw new Error(json.error || 'Something went wrong.');
    return json.user;
}
const saveSession = u => localStorage.setItem('schoolBorrowingSession', JSON.stringify({ name: u.name, email: u.email, id: u.studentId || '', role: u.role }));

const signup = document.getElementById('signup-form');
if (signup) signup.addEventListener('submit', async e => {
    e.preventDefault();
    const password = document.getElementById('signup-password').value;
    if (password !== document.getElementById('confirm-password').value) { showMessage('Passwords do not match. Please try again.'); return; }
    try {
        const user = await authPost('signup', {
            name: document.getElementById('full-name').value.trim(),
            email: document.getElementById('signup-email').value.trim().toLowerCase(),
            id: document.getElementById('student-id').value.trim(),
            password
        });
        saveSession(user);
        showMessage('Account created! Taking you to the home page…', true);
        setTimeout(() => location.href = 'index.html', 700);
    } catch (err) { showMessage(err.message); }
});

const login = document.getElementById('login-form');
if (login) login.addEventListener('submit', async e => {
    e.preventDefault();
    const role = document.getElementById('account-role')?.value || 'student';
    try {
        const user = await authPost('login', {
            email: document.getElementById('email').value.trim().toLowerCase(),
            password: document.getElementById('password').value,
            role
        });
        saveSession(user);
        showMessage('Login successful. Redirecting…', true);
        const next = new URLSearchParams(location.search).get('next');
        setTimeout(() => location.href = user.role === 'admin' ? 'admin.html'
            : (next && /^(request|my-borrowings)\.html/.test(next) ? next : 'index.html'), 350);
    } catch (err) { showMessage(err.message); }
});
