
// Get the important page elements
const welcomeMessage = document.getElementById('welcomeMessage');
const logoutButton = document.getElementById('logoutButton');
const budgetForm = document.getElementById('budgetForm');
const budgetMonth = document.getElementById('budgetMonth');
const totalLimit = document.getElementById('totalLimit');
const categoryAllocations = document.getElementById('categoryAllocations');
const budgetMessage = document.getElementById('budgetMessage');
const budgetsList = document.getElementById('budgetsList');
const budgetFormHeading = document.getElementById('budgetFormHeading');
const saveBudgetButton = document.getElementById('saveBudgetButton');
const cancelEditButton = document.getElementById('cancelEditButton');

// Store the budget currently being edited
let editingBudgetId = null;

// Store categories loaded from the backend
let expenseCategories = [];


// Check whether the user is logged in
const checkUserSession = async () => {
    try {
        const response = await fetch('https://finpulse-fxe5.onrender.com/api/auth/me', {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            window.location.href = 'index.html';
            return;
        }

        const data = await response.json();

        welcomeMessage.textContent = `Welcome, ${data.user.name}!`;

        // Load categories and existing budgets
        await loadCategories();
        await loadBudgets();

    } catch (error) {
        console.log('Session error:', error.message);
        window.location.href = 'index.html';
    }
};


// Retrieve the user's expense categories
const loadCategories = async () => {
    try {
        const response = await fetch('https://finpulse-fxe5.onrender.com/api/categories', {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            categoryAllocations.textContent = 'Could not load categories.';
            return;
        }

        const data = await response.json();

        // Keep only expense categories
        expenseCategories = data.categories.filter(category =>
            category.category_type === 'expense'
        );

        // Display an allocation field for each expense category
        categoryAllocations.replaceChildren();

        expenseCategories.forEach(category => {
            const wrapper = document.createElement('div');
            wrapper.classList.add('allocation-field');

            const label = document.createElement('label');
            label.textContent = `${category.category_name} Limit`;

            const input = document.createElement('input');
            input.type = 'number';
            input.min = '0';
            input.step = '0.01';
            input.placeholder = 'Enter amount';
            input.dataset.categoryId = category.category_id;

            wrapper.append(label, input);
            categoryAllocations.appendChild(wrapper);
        });

    } catch (error) {
        console.log('Category loading error:', error.message);
        categoryAllocations.textContent = 'Something went wrong loading categories.';
    }
};


// Retrieve all monthly budgets
const loadBudgets = async () => {
    try {
        const response = await fetch('https://finpulse-fxe5.onrender.com/api/budgets', {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            budgetsList.textContent = 'Could not load your budgets.';
            return;
        }

        const data = await response.json();

        budgetsList.replaceChildren();

        if (data.budgets.length === 0) {
            budgetsList.textContent = 'You have not created any budgets yet.';
            return;
        }

        // Display each saved budget
        for (const budget of data.budgets) {
            await loadBudgetProgress(budget.budget_id);
        }

    } catch (error) {
        console.log('Budget loading error:', error.message);
        budgetsList.textContent = 'Something went wrong loading budgets.';
    }
};


// Retrieve and display progress for one budget
const loadBudgetProgress = async (budgetId) => {
    try {
        const response = await fetch(
            `https://finpulse-fxe5.onrender.com/api/budgets/progress/${budgetId}`,
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        if (!response.ok) {
            return;
        }

        const data = await response.json();
        const budget = data.progress;

        const card = document.createElement('div');
        card.classList.add('saved-budget-card');

        const month = budget.budget_month.slice(0, 10);
        const [year, monthNumber] = month.split('-');

        const formattedMonth = new Date(
            Number(year),
            Number(monthNumber) - 1
        ).toLocaleDateString('en', {
            month: 'long',
            year: 'numeric'
        });

        const spent = Number(budget.total_spent);
        const limit = Number(budget.total_limit);
        const remaining = Number(budget.remaining_budget);

        const percentage = limit > 0
            ? Math.min((spent / limit) * 100, 100)
            : 0;

        const heading = document.createElement('h3');
        heading.textContent = formattedMonth;

        const summary = document.createElement('p');
        summary.textContent =
            `Spent: ${spent.toFixed(2)} | Remaining: ${remaining.toFixed(2)} | Limit: ${limit.toFixed(2)}`;

        const progressBar = document.createElement('div');
        progressBar.classList.add('budget-progress-bar');

        const progressFill = document.createElement('div');
        progressFill.classList.add('budget-progress-fill');
        progressFill.style.width = `${percentage}%`;

        progressBar.appendChild(progressFill);

        const categoriesTitle = document.createElement('h4');
        categoriesTitle.textContent = 'Category Progress';

        const categoryList = document.createElement('div');
        categoryList.classList.add('saved-category-list');

        budget.categories.forEach(category => {
            const categoryItem = document.createElement('div');
            categoryItem.classList.add('saved-category-item');

            const categoryName = document.createElement('strong');
            categoryName.textContent = category.category_name;

            const categoryAmounts = document.createElement('p');
            categoryAmounts.textContent =
                `${Number(category.amount_spent).toFixed(2)} / ${Number(category.limit_amount).toFixed(2)}`;

            categoryItem.append(categoryName, categoryAmounts);
            categoryList.appendChild(categoryItem);
        });

        // Create the edit button
        const editButton = document.createElement('button');
        editButton.type = 'button';
        editButton.textContent = 'Edit';
        editButton.classList.add('edit-button');

        editButton.addEventListener('click', () => {
            editBudget(budget);
        });

        // Create the delete button
        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.textContent = 'Delete';
        deleteButton.classList.add('delete-button');

        deleteButton.addEventListener('click', () => {
            deleteBudget(budget.budget_id);
        });

        card.append(
            heading,
            summary,
            progressBar,
            categoriesTitle,
            categoryList,
            editButton,
            deleteButton
        );

        budgetsList.appendChild(card);

    } catch (error) {
        console.log('Budget progress error:', error.message);
    }
};


// Create or update a monthly budget
budgetForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    budgetMessage.textContent = '';

    const monthValue = budgetMonth.value;
    const totalValue = Number(totalLimit.value);

    // Convert the selected month into YYYY-MM-01
    const formattedMonth = `${monthValue}-01`;

    // Collect category allocations
    const categories = [];

    const allocationInputs = categoryAllocations.querySelectorAll('input');

    allocationInputs.forEach(input => {
        const amount = Number(input.value);

        if (input.value !== '' && amount > 0) {
            categories.push({
                category_id: Number(input.dataset.categoryId),
                limit_amount: amount
            });
        }
    });

    if (!monthValue || totalValue <= 0 || categories.length === 0) {
        budgetMessage.textContent =
            'Enter a month, a valid total budget and at least one category allocation.';
        return;
    }

    // Prepare the budget information
    const budgetData = {
        budget_month: formattedMonth,
        total_limit: totalValue,
        categories
    };

    // Choose POST for creating and PUT for updating
    const url = editingBudgetId
        ? `https://finpulse-fxe5.onrender.com/api/budgets/${editingBudgetId}`
        : 'https://finpulse-fxe5.onrender.com/api/budgets';

    const method = editingBudgetId ? 'PUT' : 'POST';

    try {
        const response = await fetch(url, {
            method,
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(budgetData)
        });

        const data = await response.json();

        if (!response.ok) {
            budgetMessage.textContent = data.message || 'Could not save budget.';
            return;
        }

        alert(data.message);

        resetBudgetForm();
        await loadBudgets();

    } catch (error) {
        console.log('Saving budget error:', error.message);
        budgetMessage.textContent = 'Something went wrong while saving your budget.';
    }
});


// Prepare an existing budget for editing
const editBudget = (budget) => {
    editingBudgetId = budget.budget_id;

    // Fill in the existing budget details
    budgetMonth.value = budget.budget_month.slice(0, 7);
    totalLimit.value = budget.total_limit;

    // Fill in the saved category allocations
    const savedCategories = new Map(
        budget.categories.map(category => [
            Number(category.category_id),
            Number(category.limit_amount)
        ])
    );

    const allocationInputs = categoryAllocations.querySelectorAll('input');

    allocationInputs.forEach(input => {
        const categoryId = Number(input.dataset.categoryId);

        input.value = savedCategories.get(categoryId) || '';
    });

    budgetFormHeading.textContent = 'Update Monthly Budget';
    saveBudgetButton.textContent = 'Update Budget';
    cancelEditButton.hidden = false;

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
};


// Delete an existing budget
const deleteBudget = async (budgetId) => {
    const confirmed = confirm('Are you sure you want to delete this budget?');

    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(
            `https://finpulse-fxe5.onrender.com/api/budgets/${budgetId}`,
            {
                method: 'DELETE',
                credentials: 'include'
            }
        );

        const data = await response.json();

        if (!response.ok) {
            alert(data.message || 'Could not delete budget.');
            return;
        }

        alert(data.message);

        await loadBudgets();

    } catch (error) {
        console.log('Delete budget error:', error.message);
        alert('Something went wrong while deleting the budget.');
    }
};


// Reset the form after saving or cancelling an edit
const resetBudgetForm = () => {
    budgetForm.reset();

    editingBudgetId = null;

    budgetFormHeading.textContent = 'Create Monthly Budget';
    saveBudgetButton.textContent = 'Save Budget';
    cancelEditButton.hidden = true;

    budgetMessage.textContent = '';
};


// Cancel editing
cancelEditButton.addEventListener('click', resetBudgetForm);


// Log out the user
logoutButton.addEventListener('click', async () => {
    try {
        const response = await fetch('https://finpulse-fxe5.onrender.com/api/auth/logout', {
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


// Start the page
checkUserSession();
