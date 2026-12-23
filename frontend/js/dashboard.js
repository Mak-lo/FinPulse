
// Dashboard elements
const welcomeMessage = document.getElementById('welcomeMessage');

const logoutButton = document.getElementById('logoutButton');


const transactionRows = document.getElementById('transactionRows');

const totalBalanceElement = document.getElementById('totalBalance');
const totalIncomeElement = document.getElementById('totalIncome');
const totalExpensesElement = document.getElementById('totalExpenses');
const totalSavingsElement = document.getElementById('totalSavings');



const budgetCategoriesElement = document.getElementById('budgetCategories');

// Store chart instances
let monthlyChart = null;
let expenseChart = null;

// Format amounts to two decimal places
const formatAmount = (amount) => {
    return Number(amount || 0).toFixed(2);
};

// Check whether the user is logged in
const checkUserSession = async () => {
    try {
        const response = await fetch(
            'https://finpulse-fxe5.onrender.com/api/auth/me',
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (!response.ok) {
            window.location.href = 'index.html';
            return;
        }

        const data = await response.json();

        welcomeMessage.textContent = `Welcome, ${data.user.name}!`;
// Show the welcome pop-up only once per user
const welcomeDialog = document.getElementById('welcomeDialog');
const closeWelcomeDialog = document.getElementById('closeWelcomeDialog');

const userKey = data.user.user_id || data.user.email;

if (welcomeDialog && userKey) {
    const welcomeKey = `finpulseWelcomeSeen_${userKey}`;

    if (localStorage.getItem(welcomeKey) !== 'true') {
        welcomeDialog.showModal();
        localStorage.setItem(welcomeKey, 'true');
    }

    closeWelcomeDialog.addEventListener('click', () => {
        welcomeDialog.close();
    });
}

        await loadDashboard();

    } catch (error) {
        console.log('Error checking user session:', error.message);
        window.location.href = 'index.html';
    }
};

// Load all dashboard information
const loadDashboard = async () => {
    const transactions = await loadTransactions();

   

    await loadDashboardSummary();
    await loadSavingsOverview();
    await loadBudgetOverview(transactions);
};
// Load recent transactions
const loadTransactions = async () => {
    try {
        const response = await fetch(
            'https://finpulse-fxe5.onrender.com/api/transactions',
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (!response.ok) {
            transactionRows.innerHTML = `
                <tr>
                    <td colspan="5">Could not load transactions.</td>
                </tr>
            `;

            return [];
        }

        const data = await response.json();
        const transactions = data.transactions || [];

        transactionRows.replaceChildren();

        if (transactions.length === 0) {
            transactionRows.innerHTML = `
                <tr>
                    <td colspan="5">You haven't recorded any transactions yet.</td>
                </tr>
            `;

            createMonthlyChart([]);
            createExpenseChart([]);

            return [];
        }

        // Sort transactions from newest to oldest
        const sortedTransactions = [...transactions].sort((a, b) =>
            new Date(b.transaction_date) - new Date(a.transaction_date)
        );

        // Display the five most recent transactions
        sortedTransactions.slice(0, 5).forEach(transaction => {
            const row = document.createElement('tr');

            const dateParts = transaction.transaction_date
                .slice(0, 10)
                .split('-');

            const formattedDate = new Date(
                Number(dateParts[0]),
                Number(dateParts[1]) - 1,
                Number(dateParts[2])
            ).toLocaleDateString();

            const dateCell = document.createElement('td');
            dateCell.textContent = formattedDate;

            const descriptionCell = document.createElement('td');
            descriptionCell.textContent =
                transaction.description || 'No description';

            const categoryCell = document.createElement('td');
            categoryCell.textContent =
                transaction.category_name || 'Uncategorised';

            const typeCell = document.createElement('td');
            typeCell.textContent = transaction.transaction_type;
            typeCell.classList.add(transaction.transaction_type);

            const amountCell = document.createElement('td');
            amountCell.textContent = formatAmount(transaction.amount);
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

        createMonthlyChart(transactions);
        createExpenseChart(transactions);

        return transactions;

    } catch (error) {
        console.log('Error loading transactions:', error.message);

        transactionRows.innerHTML = `
            <tr>
                <td colspan="5">Something went wrong while loading transactions.</td>
            </tr>
        `;

        return [];
    }
};

// Load income, expenses and balance

const loadDashboardSummary = async () => {
    try {
        const response = await fetch(
            'https://finpulse-fxe5.onrender.com/api/dashboard/summary',
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (!response.ok) {
            console.log('Could not load dashboard summary.');
            return;
        }

        const data = await response.json();

        const totalIncome = Number(data.summary.total_income || 0);
        const totalExpenses = Number(data.summary.total_expenses || 0);
        const totalSavings = Number(data.summary.total_savings || 0);

        const totalBalance =
            totalIncome - totalExpenses - totalSavings;

        totalIncomeElement.textContent = formatAmount(totalIncome);
        totalExpensesElement.textContent = formatAmount(totalExpenses);
        totalBalanceElement.textContent = formatAmount(totalBalance);
        totalSavingsElement.textContent = formatAmount(totalSavings);

    } catch (error) {
        console.log('Error loading dashboard summary:', error.message);
    }
};

// Create the monthly income and expenses chart
const createMonthlyChart = (transactions) => {
    const canvas = document.getElementById('monthlyChart');

    if (!canvas || typeof Chart === 'undefined') {
        console.log('Chart.js or monthly chart canvas is missing.');
        return;
    }

    const months = [];
    const incomeData = [];
    const expenseData = [];

    const today = new Date();

    // Prepare the last six months
    for (let i = 5; i >= 0; i--) {
        const date = new Date(
            today.getFullYear(),
            today.getMonth() - i,
            1
        );

        const year = date.getFullYear();
        const month = date.getMonth();

        months.push(
            date.toLocaleDateString('en', { month: 'short' })
        );

        let income = 0;
        let expenses = 0;

        transactions.forEach(transaction => {
            const transactionDate = new Date(
                transaction.transaction_date.slice(0, 10) + 'T00:00:00'
            );

            if (
                transactionDate.getFullYear() === year &&
                transactionDate.getMonth() === month
            ) {
                const amount = Number(transaction.amount || 0);

                if (transaction.transaction_type === 'income') {
                    income += amount;
                }

                if (transaction.transaction_type === 'expense') {
                    expenses += amount;
                }
            }
        });

        incomeData.push(income);
        expenseData.push(expenses);
    }

    if (monthlyChart) {
        monthlyChart.destroy();
    }

    monthlyChart = new Chart(canvas, {
        type: 'bar',

        data: {
            labels: months,

            datasets: [
                {
                    label: 'Income',
                    data: incomeData
                },
                {
                    label: 'Expenses',
                    data: expenseData
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
};

// Create the expense breakdown chart
const createExpenseChart = (transactions) => {
    const canvas = document.getElementById('expenseChart');

    if (!canvas || typeof Chart === 'undefined') {
        console.log('Chart.js or expense chart canvas is missing.');
        return;
    }

    const categoryTotals = {};

    // Group expenses by category
    transactions.forEach(transaction => {
        if (transaction.transaction_type === 'expense') {
            const category =
                transaction.category_name || 'Uncategorised';

            const amount = Number(transaction.amount || 0);

            categoryTotals[category] =
                (categoryTotals[category] || 0) + amount;
        }
    });

    const categories = Object.keys(categoryTotals);
    const amounts = Object.values(categoryTotals);

    if (expenseChart) {
        expenseChart.destroy();
    }

    expenseChart = new Chart(canvas, {
        type: 'pie',

        data: {
            labels: categories,

            datasets: [
                {
                    label: 'Expenses',
                    data: amounts
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });
};

// Load the total amount saved across all goals
const loadSavingsOverview = async () => {
    try {
        const response = await fetch(
            'https://finpulse-fxe5.onrender.com/api/savings',
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (!response.ok) {
            console.log('Could not load savings information.');
            totalSavingsElement.textContent = '0.00';
            return;
        }

        const data = await response.json();
        const goals = data.goals || [];

        let totalSaved = 0;

        // Get the saved amount for each goal
        for (const goal of goals) {
            const progressResponse = await fetch(
                `https://finpulse-fxe5.onrender.com/api/savings/${goal.goal_id}/progress`,
                {
                    method: 'GET',
                    credentials: 'include'
                }
            );

            if (!progressResponse.ok) {
                continue;
            }

            const progressData = await progressResponse.json();

            totalSaved += Number(
                progressData.progress.amount_saved || 0
            );
        }

        totalSavingsElement.textContent = formatAmount(totalSaved);

    } catch (error) {
        console.log('Error loading savings information:', error.message);
        totalSavingsElement.textContent = '0.00';
    }
};
// Load the current month's budget
const loadBudgetOverview = async () => {
    try {
        const response = await fetch(
            'https://finpulse-fxe5.onrender.com/api/budgets',
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (!response.ok) {
            budgetCategoriesElement.textContent =
                'Could not load budget information.';
            return;
        }

        const data = await response.json();
        const budgets = data.budgets || [];

        const today = new Date();

        const currentMonth =
            `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

        // Find this month's budget
        const currentBudget = budgets.find(budget =>
            budget.budget_month.slice(0, 7) === currentMonth
        );

        if (!currentBudget) {
            budgetCategoriesElement.textContent =
                'You have not created a budget for this month yet.';
            return;
        }

        const progressResponse = await fetch(
            `https://finpulse-fxe5.onrender.com/api/budgets/progress/${currentBudget.budget_id}`,
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (!progressResponse.ok) {
            budgetCategoriesElement.textContent =
                'Could not load this budget.';
            return;
        }

        const progressData = await progressResponse.json();
        const budget = progressData.progress;

        budgetCategoriesElement.replaceChildren();

        if (!budget.categories || budget.categories.length === 0) {
            budgetCategoriesElement.textContent =
                'No category allocations found for this budget.';
            return;
        }

        // Display each budget category
        budget.categories.forEach(category => {
            const wrapper = document.createElement('div');
            wrapper.classList.add('budget-category');

            const heading = document.createElement('h3');
            heading.textContent = category.category_name;

            const spent = Number(category.amount_spent || 0);
            const limit = Number(category.limit_amount || 0);

            const amounts = document.createElement('p');
            amounts.textContent =
                `${formatAmount(spent)} / ${formatAmount(limit)}`;

            const progressBar = document.createElement('progress');
            progressBar.max = 100;

            progressBar.value = limit > 0
                ? Math.min((spent / limit) * 100, 100)
                : 0;

            progressBar.style.width = '100%';

            wrapper.append(
                heading,
                amounts,
                progressBar
            );

            budgetCategoriesElement.appendChild(wrapper);
        });

    } catch (error) {
        console.log('Error loading budget overview:', error.message);

        budgetCategoriesElement.textContent =
            'Something went wrong while loading budgets.';
    }
};

// Log out the user
logoutButton.addEventListener('click', async () => {
    try {
        const response = await fetch(
            'https://finpulse-fxe5.onrender.com/api/auth/logout',
            {
                method: 'POST',
                credentials: 'include'
            }
        );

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

// Start the dashboard
checkUserSession();
