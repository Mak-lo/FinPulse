// Get the welcome message element
const welcomeMessage = document.getElementById('welcomeMessage');

// Get the logout button
const logoutButton = document.getElementById('logoutButton');

// Function to retrieve and display the user's transactions
const loadTransactions = async () => {
    try {

        // Request transaction history from the backend
        const response = await fetch('http://127.0.0.1:5000/api/transactions', {
            method: 'GET',
            credentials: 'include'
        });

        // Get the transaction table body
        const transactionRows = document.getElementById('transactionRows');

        // Check whether the request was successful
        if (!response.ok) {
            transactionRows.innerHTML = `
                <tr>
                    <td colspan="5">Could not load transactions.</td>
                </tr>
            `;
            return;
        }

        // Convert the response into JavaScript data
        const data = await response.json();

        // Clear the existing table contents
        transactionRows.replaceChildren();

        // Check whether the user has any transactions
        if (data.transactions.length === 0) {
            transactionRows.innerHTML = `
                <tr>
                    <td colspan="5">You haven't recorded any transactions yet.</td>
                </tr>
            `;
            return;
        }

        // Go through each transaction returned by the backend
        data.transactions.forEach(transaction => {

            // Create a new table row
            const row = document.createElement('tr');

            // Format the transaction date without shifting the day
            const dateParts = transaction.transaction_date.slice(0, 10).split('-');
            const formattedDate = new Date(
                Number(dateParts[0]),
                Number(dateParts[1]) - 1,
                Number(dateParts[2])
            ).toLocaleDateString();

            // Format the transaction amount to two decimal places
            const formattedAmount = Number(transaction.amount).toFixed(2);

            // Create the date cell
            const dateCell = document.createElement('td');
            dateCell.textContent = formattedDate;

            // Create the description cell
            const descriptionCell = document.createElement('td');
            descriptionCell.textContent = transaction.description || 'No description';

            // Create the category cell
            const categoryCell = document.createElement('td');
            categoryCell.textContent = transaction.category_name;

            // Create the transaction type cell
            const typeCell = document.createElement('td');
            typeCell.textContent = transaction.transaction_type;
            typeCell.classList.add(transaction.transaction_type);

            // Create the amount cell
            const amountCell = document.createElement('td');
            amountCell.textContent = formattedAmount;
            amountCell.classList.add(transaction.transaction_type);

            // Add all five cells to the row
            row.append(
                dateCell,
                descriptionCell,
                categoryCell,
                typeCell,
                amountCell
            );

            // Add the completed row to the table
            transactionRows.appendChild(row);
        });

    } catch (error) {

        // Handle unexpected errors
        console.log('Error loading transactions:', error.message);

        document.getElementById('transactionRows').innerHTML = `
            <tr>
                <td colspan="5">Something went wrong while loading transactions.</td>
            </tr>
        `;
    }
};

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

        // Load the user's transaction history
await loadTransactions();
  // Load the dashboard financial summary
await loadDashboardSummary();

    } catch (error) {
        console.log('Error checking user session:', error.message);
        window.location.href = 'index.html';
    }
  
};

// Listen for logout button clicks
logoutButton.addEventListener('click', async () => {
  try {
      const response = await fetch('http://127.0.0.1:5000/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
    });

    const data = await response.json();

    if (response.ok) {
        alert(data.message);
        window.location.href = 'index.html';
    } else {
        alert(data.message);
    }

 } catch (error) {
    console.log('Logout error:', error.message);
    alert('Could not log out. Please try again.');
 }
 });


// Function to retrieve and display the dashboard financial summary
const loadDashboardSummary = async () => {
    try {

        // Request the financial summary from the backend
        const response = await fetch(
            'http://127.0.0.1:5000/api/dashboard/summary',
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        // Check whether the request was successful
        if (!response.ok) {
            console.log('Could not load dashboard summary');
            return;
        }

        // Convert the response into JavaScript data
        const data = await response.json();

        // Retrieve the income and expense totals
        const totalIncome = Number(data.summary.total_income);
        const totalExpenses = Number(data.summary.total_expenses);

        // Calculate the remaining balance
        const totalBalance = totalIncome - totalExpenses;

        // Display the calculated figures on the dashboard
        document.getElementById('totalIncome').textContent =
            totalIncome.toFixed(2);

        document.getElementById('totalExpenses').textContent =
            totalExpenses.toFixed(2);

        document.getElementById('totalBalance').textContent =
            totalBalance.toFixed(2);

    } catch (error) {

        // Handle unexpected errors
        console.log('Error loading dashboard summary:', error.message);
    }
};


// Run the session check
checkUserSession();