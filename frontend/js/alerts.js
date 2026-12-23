
// Get important page elements
const welcomeMessage = document.getElementById('welcomeMessage');
const logoutButton = document.getElementById('logoutButton');
const alertsList = document.getElementById('alertsList');
const alertsMessage = document.getElementById('alertsMessage');
const unreadCount = document.getElementById('unreadCount');
const markAllReadButton = document.getElementById('markAllReadButton');

const API_URL = 'https://finpulse-fxe5.onrender.com/api';

// Check whether the user is logged in
const checkUserSession = async () => {
    try {
        const response = await fetch(`${API_URL}/auth/me`, {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            window.location.href = 'index.html';
            return;
        }

        const data = await response.json();

        welcomeMessage.textContent = `Welcome, ${data.user.name}!`;

        await loadAlerts();

    } catch (error) {
        console.log('Session error:', error.message);
        window.location.href = 'index.html';
    }
};


// Retrieve alerts from the backend
const loadAlerts = async () => {
    try {
        const response = await fetch(`${API_URL}/alerts`, {
            method: 'GET',
            credentials: 'include'
        });

        const data = await response.json();

        if (!response.ok) {
            alertsList.textContent = data.message || 'Could not load alerts.';
            return;
        }

        displayAlerts(data.alerts);

    } catch (error) {
        console.log('Alert loading error:', error.message);
        alertsList.textContent = 'Something went wrong loading your alerts.';
    }
};


// Display alerts on the page
const displayAlerts = (alerts) => {
    alertsList.replaceChildren();

    const unreadAlerts = alerts.filter(alert => !alert.is_read);

    unreadCount.textContent =
        `${unreadAlerts.length} unread alert(s)`;

    markAllReadButton.disabled = unreadAlerts.length === 0;

    if (alerts.length === 0) {
        alertsList.textContent = 'You have no alerts at the moment.';
        return;
    }

    alerts.forEach(alert => {
        const card = document.createElement('div');
        card.classList.add('alert-card');

        card.classList.add(
            alert.is_read ? 'read-alert' : 'unread-alert'
        );

        const heading = document.createElement('h3');

        if (alert.alert_type === 'budget_warning') {
            heading.textContent = 'Budget Warning';
        } else if (alert.alert_type === 'budget_exceeded') {
            heading.textContent = 'Budget Exceeded';
        } else if (alert.alert_type === 'savings_milestone') {
            heading.textContent = 'Savings Milestone';
        } else {
            heading.textContent = 'Notification';
        }

        const message = document.createElement('p');
        message.textContent = alert.message;

        const date = document.createElement('small');

        date.textContent = new Date(
            alert.created_at
        ).toLocaleString();

        const status = document.createElement('span');

        status.textContent = alert.is_read ? 'Read' : 'Unread';
        status.classList.add('alert-status');

        card.append(heading, message, date, status);

        // Only unread alerts need a mark-as-read button
        if (!alert.is_read) {
            const readButton = document.createElement('button');

            readButton.type = 'button';
            readButton.textContent = 'Mark as Read';

            readButton.addEventListener('click', () => {
                markAlertRead(alert.alert_id);
            });

            card.appendChild(readButton);
        }

        alertsList.appendChild(card);
    });
};


// Mark an individual alert as read
const markAlertRead = async (alertId) => {
    try {
        const response = await fetch(
            `${API_URL}/alerts/${alertId}/read`,
            {
                method: 'PATCH',
                credentials: 'include'
            }
        );

        const data = await response.json();

        if (!response.ok) {
            alertsMessage.textContent =
                data.message || 'Could not update alert.';
            return;
        }

        alertsMessage.textContent = 'Alert marked as read.';

        await loadAlerts();

    } catch (error) {
        console.log('Mark alert error:', error.message);
        alertsMessage.textContent = 'Something went wrong.';
    }
};


// Mark all alerts as read
markAllReadButton.addEventListener('click', async () => {
    try {
        const response = await fetch(`${API_URL}/alerts/read-all`, {
            method: 'PATCH',
            credentials: 'include'
        });

        const data = await response.json();

        if (!response.ok) {
            alertsMessage.textContent =
                data.message || 'Could not update alerts.';
            return;
        }

        alertsMessage.textContent = 'All alerts marked as read.';

        await loadAlerts();

    } catch (error) {
        console.log('Mark all alerts error:', error.message);
        alertsMessage.textContent = 'Something went wrong.';
    }
});


// Log out the user
logoutButton.addEventListener('click', async () => {
    try {
        const response = await fetch(`${API_URL}/auth/logout`, {
            method: 'POST',
            credentials: 'include'
        });

        const data = await response.json();

        if (response.ok) {
            window.location.href = 'index.html';
        } else {
            alert(data.message);
        }

    } catch (error) {
        console.log('Logout error:', error.message);
        alert('Could not log out. Please try again.');
    }
});


// Start the page
checkUserSession();
