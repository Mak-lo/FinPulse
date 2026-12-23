
// Get the HTML elements we need
const incomeForm = document.getElementById('incomeForm');
const expenseForm = document.getElementById('expenseForm');
const incomeCategory = document.getElementById('incomeCategory');
const expenseCategory = document.getElementById('expenseCategory');
const transactionRows = document.getElementById('transactionRows');
const logoutButton = document.getElementById('logoutButton');

// Keep track of the transaction currently being edited
let editingTransactionId = null;
let editingTransactionType = null;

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
        const response = await fetch('https://finpulse-fxe5.onrender.com/api/categories', {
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
        // Check whether we are editing or adding a transaction
const isEditing = editingTransactionId !== null;

// Choose the correct API URL
const url = isEditing
    ? `https://finpulse-fxe5.onrender.com/api/transactions/${editingTransactionId}`
    : `https://finpulse-fxe5.onrender.com/api/transactions/${type}`;

// Send the request to the backend
const response = await fetch(url, {
    method: isEditing ? 'PUT' : 'POST',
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
});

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

// Handle the form after a successful save
if (isEditing) {

    // Exit editing mode
    resetEditMode();

} else {

    // Clear the form after adding a new transaction
    const form = isIncome ? incomeForm : expenseForm;

    form.reset();

    // Set the date field back to today
    document.getElementById(
        isIncome ? 'incomeDate' : 'expenseDate'
    ).value = localDate;
}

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

// Load an existing transaction into its form for editing
const editTransaction = (transaction) => {

    // Determine whether this is an income or expense
    const isIncome = transaction.transaction_type === 'income';

    // Get the correct form
    const form = isIncome ? incomeForm : expenseForm;

    // Remember which transaction is being edited
    editingTransactionId = transaction.transaction_id;
    editingTransactionType = transaction.transaction_type;

    // Fill in the existing transaction details
    document.getElementById(
        isIncome ? 'incomeAmount' : 'expenseAmount'
    ).value = transaction.amount;

    document.getElementById(
        isIncome ? 'incomeCategory' : 'expenseCategory'
    ).value = transaction.category_id;

    document.getElementById(
        isIncome ? 'incomeDescription' : 'expenseDescription'
    ).value = transaction.description || '';

    document.getElementById(
        isIncome ? 'incomeDate' : 'expenseDate'
    ).value = transaction.transaction_date.slice(0, 10);

    // Change the form heading and submit button
    form.querySelector('h3').textContent =
        isIncome ? 'Edit Income' : 'Edit Expense';

    form.querySelector('button[type="submit"]').textContent =
        'Save Changes';

    // Create a Cancel button if one doesn't already exist
    if (!form.querySelector('.cancel-edit-button')) {

        const cancelButton = document.createElement('button');

        cancelButton.type = 'button';
        cancelButton.textContent = 'Cancel';
        cancelButton.classList.add('cancel-edit-button');

        cancelButton.addEventListener('click', () => {
            resetEditMode();
        });

        form.appendChild(cancelButton);
    }

    // Bring the selected form into view
    form.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
    });
};


// Reset the form after editing or cancelling
const resetEditMode = () => {

    const form = editingTransactionType === 'income'
        ? incomeForm
        : expenseForm;

    if (form) {
        form.reset();

        form.querySelector('h3').textContent =
            editingTransactionType === 'income'
                ? 'Add Income'
                : 'Add Expense';

        form.querySelector('button[type="submit"]').textContent =
            editingTransactionType === 'income'
                ? 'Add Income'
                : 'Add Expense';

        const cancelButton = form.querySelector('.cancel-edit-button');

        if (cancelButton) {
            cancelButton.remove();
        }

        document.getElementById(
            editingTransactionType === 'income'
                ? 'incomeDate'
                : 'expenseDate'
        ).value = localDate;
    }

    editingTransactionId = null;
    editingTransactionType = null;
};


// Retrieve the user's transaction history
const loadTransactions = async () => {
    try {
        const response = await fetch('https://finpulse-fxe5.onrender.com/api/transactions', {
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

            cell.colSpan = 6;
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

            // Create the Actions cell
const actionsCell = document.createElement('td');

// Create the Edit button
const editButton = document.createElement('button');
editButton.textContent = 'Edit';
editButton.classList.add('edit-button');

// Create the Delete button
const deleteButton = document.createElement('button');
deleteButton.textContent = 'Delete';
deleteButton.classList.add('delete-button');

// Handle the Edit button click
editButton.addEventListener('click', () => {
    editTransaction(transaction);
});

// Handle the Delete button click
deleteButton.addEventListener('click', async () => {

    // Ask the user to confirm deletion
    const confirmed = confirm(
        'Are you sure you want to delete this transaction?'
    );

    // Stop if the user selects Cancel
    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(
            `https://finpulse-fxe5.onrender.com/api/transactions/${transaction.transaction_id}`,
            {
                method: 'DELETE',
                credentials: 'include'
            }
        );

        const data = await response.json();

        if (response.status === 401) {
            window.location.href = 'index.html';
            return;
        }

        if (!response.ok) {
            alert(data.message || 'Could not delete transaction.');
            return;
        }

        alert(data.message);

        // Refresh the transaction history
        await loadTransactions();

    } catch (error) {
        console.log('Transaction deletion error:', error.message);
        alert('Something went wrong while deleting the transaction.');
    }
});
// Add both buttons to the Actions cell
actionsCell.append(editButton, deleteButton);

            const amountCell = document.createElement('td');
            amountCell.textContent = formattedAmount;
            amountCell.classList.add(transaction.transaction_type);

            row.append(
                dateCell,
                descriptionCell,
                categoryCell,
                typeCell,
                amountCell,
                actionsCell
            );

            transactionRows.appendChild(row);
        });

    } catch (error) {
        console.log('Transaction loading error:', error.message);

        transactionRows.innerHTML = `
            <tr>
                <td colspan="6">Could not load transaction history.</td>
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
        const response = await fetch('https://finpulse-fxe5.onrender.com/api/auth/logout', {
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
