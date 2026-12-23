
// Get the login form
const loginForm = document.getElementById('loginForm');

// Listen for form submission
loginForm.addEventListener('submit', async (event) => {

    // Prevent the page from refreshing
    event.preventDefault();

    // Get the values entered by the user
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    // Send login information to the backend
    const response = await fetch('https://finpulse-fxe5.onrender.com/api/auth/login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            email,
            password
        }),
        credentials: 'include'
    });

    // Get the response from the backend
    const data = await response.json();

    if (response.ok) {
        alert('Login successful!');

        window.location.href = 'dashboard.html';
    } else {
        alert(data.message);
    }

});
