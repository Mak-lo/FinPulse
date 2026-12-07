// Get the welcome message element
const welcomeMessage = document.getElementById('welcomeMessage');

// Check whether the user is logged in
const checkUserSession = async () => {
    try {
        const response = await fetch('http://127.0.0.1:5000/api/auth/me', {
            method: 'GET',
            credentials: 'include' //include session cookie
        });

        if (!response.ok) {
            window.location.href = 'index.html';
            return;
        }

        const data = await response.json();

        welcomeMessage.textContent = `Welcome, ${data.user.name}!`;

    } catch (error) {
        console.log('Error checking user session:', error.message);
        window.location.href = 'index.html';
    }
};

// Run the session check
checkUserSession();