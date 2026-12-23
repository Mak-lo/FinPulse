// Get the notification badge
const unreadAlertBadge = document.getElementById('unreadAlertBadge');

// Load the number of unread alerts
const loadUnreadAlertCount = async () => {
    try {
        const response = await fetch(
            'https://finpulse-fxe5.onrender.com/api/alerts',
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (!response.ok) {
            return;
        }

        const data = await response.json();

        const alerts = data.alerts || [];

        const unreadAlerts = alerts.filter(
            alert => !alert.is_read
        );

        const count = unreadAlerts.length;

        unreadAlertBadge.textContent = count;
        unreadAlertBadge.hidden = count === 0;

    } catch (error) {
        console.log('Could not load unread alert count:', error.message);
    }
};

// Start loading the notification count
if (unreadAlertBadge) {
    loadUnreadAlertCount();
}