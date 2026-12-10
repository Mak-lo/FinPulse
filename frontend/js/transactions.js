
// Get the HTML elements we need
const incomeForm = document.getElementById('incomeForm');
const expenseForm = document.getElementById('expenseForm');
const incomeCategory = document.getElementById('incomeCategory');
const expenseCategory = document.getElementById('expenseCategory');
const transactionRows = document.getElementById('transactionRows');
const logoutButton = document.getElementById('logoutButton');


// Set today's date in the date fields
const today = new Date();
const localDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
].join('-');

document.getElementById('incomeDate').value = localDate;
document.getElementById('expenseDate').value = localDate;


// Retrieve categories from the database
const loadCategories = async () => {
    try {
        const response = await fetch('http://127.0.0.1:5000/api/categories', {
            method: 'GET',
            credentials: 'include'
        });

        if (response.status === 401) {
            window.location.href = 'index.html';
            return;
        }

        if (!response.ok) {
            throw new Error('Could not retrieve categories');
        }

        const data = await response.json();

        // Add the retrieved categories to the correct dropdowns
        data.categories.forEach(category => {

            const option = document.createElement('option');

            option.value = category.category_id;
            option.textContent = category.category_name;

            if (category.category_type === 'income') {
                incomeCategory.appendChild(option);
            } else if (category.category_type === 'expense') {
                expenseCategory.appendChild(option);
            }
        });

    } catch (error) {
        console.log('Category loading error:', error.message);
        alert('Could not load your categories. Please refresh the page.');
    }
};


// Add a new income or expense
const submitTransaction = async (event, type) => {

    // Stop the form from refreshing the page
    event.preventDefault();

    const isIncome = type === 'income';

    // Get the correct form fields
    const amount = document.getElementById(
        isIncome ? 'incomeAmount' : 'expenseAmount'
    ).value;

    const categoryId = document.getElementById(
        isIncome ? 'incomeCategory' : 'expenseCategory'
    ).value;

    const description = document.getElementById(
        isIncome ? 'incomeDescription' : 'expenseDescription'
    ).value;

    const transactionDate = document.getElementById(
        isIncome ? 'incomeDate' : 'expenseDate'
    ).value;

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/api/transactions/${type}`,
            {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    amount,
                    categoryId,
                    description,
                    transactionDate
                })
            }
        );

        const data = await response.json();

        if (response.status === 401) {
            window.location.href = 'index.html';
            return;
        }

        if (!response.ok) {
            alert(data.message || 'Could not save transaction.');
            return;
        }

        alert(data.message);

        // Clear the form after successful submission
        const form = isIncome ? incomeForm : expenseForm;
        form.reset();

        // Set the date field back to today
        document.getElementById(
            isIncome ? 'incomeDate' : 'expenseDate'
        ).value = localDate;

        // Refresh the transaction history
        await loadTransactions();

    } catch (error) {
        console.log('Transaction submission error:', error.message);
        alert('Something went wrong. Please try again.');
    }
};


// Retrieve the user's transaction history
const loadTransactions = async () => {
    try {
        const response = await fetch('http://127.0.0.1:5000/api/transactions', {
            method: 'GET',
            credentials: 'include'
        });

        if (response.status === 401) {
            window.location.href = 'index.html';
            return;
        }

        if (!response.ok) {
            throw new Error('Could not retrieve transactions');
        }

        const data = await response.json();

        // Remove the loading message or previous rows
        transactionRows.replaceChildren();

        // Check whether the user has recorded any transactions
        if (data.transactions.length === 0) {
            const row = document.createElement('tr');
            const cell = document.createElement('td');

            cell.colSpan = 5;
            cell.textContent = "You haven't recorded any transactions yet.";

            row.appendChild(cell);
            transactionRows.appendChild(row);

            return;
        }

        // Display each transaction in the table
        data.transactions.forEach(transaction => {

            const row = document.createElement('tr');

            // Format the transaction date
            const dateParts = transaction.transaction_date
                .slice(0, 10)
                .split('-');

            const formattedDate = new Date(
                Number(dateParts[0]),
                Number(dateParts[1]) - 1,
                Number(dateParts[2])
            ).toLocaleDateString();

            // Format the amount to two decimal places
            const formattedAmount = Number(transaction.amount).toFixed(2);

            const dateCell = document.createElement('td');
            dateCell.textContent = formattedDate;

            const descriptionCell = document.createElement('td');
            descriptionCell.textContent =
                transaction.description || 'No description';

            const categoryCell = document.createElement('td');
            categoryCell.textContent = transaction.category_name;

            const typeCell = document.createElement('td');
            typeCell.textContent = transaction.transaction_type;
            typeCell.classList.add(transaction.transaction_type);

            const amountCell = document.createElement('td');
            amountCell.textContent = formattedAmount;
            amountCell.classList.add(transaction.transaction_type);

            row.append(
                dateCell,
                descriptionCell,
                categoryCell,
                typeCell,
                amountCell
            );

            transactionRows.appendChild(row);
        });

    } catch (error) {
        console.log('Transaction loading error:', error.message);

        transactionRows.innerHTML = `
            <tr>
                <td colspan="5">Could not load transaction history.</td>
            </tr>
        `;
    }
};


// Handle the income form submission
incomeForm.addEventListener('submit', (event) => {
    submitTransaction(event, 'income');
});


// Handle the expense form submission
expenseForm.addEventListener('submit', (event) => {
    submitTransaction(event, 'expense');
});


// Handle logout
logoutButton.addEventListener('click', async () => {
    try {
        const response = await fetch('http://127.0.0.1:5000/api/auth/logout', {
            method: 'POST',
            credentials: 'include'
        });

        const data = await response.json();

        if (response.ok) {
            window.location.href = 'index.html';
        } else {
            alert(data.message || 'Could not log out.');
        }

    } catch (error) {
        console.log('Logout error:', error.message);
        alert('Could not log out. Please try again.');
    }
});


// Load the page data when the page opens
loadCategories();
loadTransactions();
