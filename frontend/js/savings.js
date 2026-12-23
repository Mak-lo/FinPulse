
// Get the form elements
const savingsForm = document.getElementById('savingsForm');
const goalNameInput = document.getElementById('goalName');
const targetAmountInput = document.getElementById('targetAmount');
const targetDateInput = document.getElementById('targetDate');
const savingsMessage = document.getElementById('savingsMessage');
const savingsGoalsList = document.getElementById('savingsGoalsList');
const logoutButton = document.getElementById('logoutButton');


// Create a new savings goal
const createSavingsGoal = async (event) => {
    event.preventDefault();

    const goalName = goalNameInput.value.trim();
    const targetAmount = Number(targetAmountInput.value);
    const targetDate = targetDateInput.value;

    if (!goalName || !Number.isFinite(targetAmount) || targetAmount <= 0) {
        savingsMessage.textContent = 'Please enter a valid goal name and target amount.';
        return;
    }

    try {
        const response = await fetch('https://finpulse-fxe5.onrender.com/api/savings', {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                goal_name: goalName,
                target_amount: targetAmount,
                target_date: targetDate || null
            })
        });

        const data = await response.json();

        if (!response.ok) {
            savingsMessage.textContent = data.message || 'Failed to create savings goal.';
            return;
        }

        savingsMessage.textContent = 'Savings goal created successfully!';

        savingsForm.reset();

        await loadSavingsGoals();

    } catch (error) {
        console.log(error);
        savingsMessage.textContent = 'Unable to connect to the server.';
    }
};


// Retrieve and display savings goals
const loadSavingsGoals = async () => {
    try {
        const response = await fetch('https://finpulse-fxe5.onrender.com/api/savings', {
            method: 'GET',
            credentials: 'include'
        });

        if (response.status === 401) {
            window.location.href = 'index.html';
            return;
        }

        const data = await response.json();

        if (!response.ok) {
            savingsGoalsList.textContent = data.message || 'Failed to load savings goals.';
            return;
        }

        if (data.goals.length === 0) {
            savingsGoalsList.innerHTML = '<p>You have not created any savings goals yet.</p>';
            return;
        }

        savingsGoalsList.innerHTML = '';

        for (const goal of data.goals) {
            await displaySavingsGoal(goal);
        }

    } catch (error) {
        console.log(error);
        savingsGoalsList.textContent = 'Unable to load savings goals.';
    }
};


// Display an individual savings goal
const displaySavingsGoal = async (goal) => {
    try {
        const response = await fetch(
            `https://finpulse-fxe5.onrender.com/api/savings/${goal.goal_id}/progress`,
            {
                method: 'GET',
                credentials: 'include'
            }
        );

        const data = await response.json();

        if (!response.ok) {
            return;
        }

        const progress = data.progress;

        const target = Number(progress.target_amount);
        const saved = Number(progress.amount_saved);
        const remaining = Number(progress.amount_remaining);

        const percentage = Math.min(
            (saved / target) * 100,
            100
        );

        const goalCard = document.createElement('div');
        goalCard.className = 'dashboard-panel';

        const heading = document.createElement('h3');
        heading.textContent = progress.goal_name;

        const status = document.createElement('p');
        status.textContent = `Status: ${progress.status}`;

        const targetText = document.createElement('p');
        targetText.textContent = `Target: ${target.toFixed(2)}`;

        const savedText = document.createElement('p');
        savedText.textContent = `Amount saved: ${saved.toFixed(2)}`;

        const remainingText = document.createElement('p');
        remainingText.textContent = `Remaining: ${remaining.toFixed(2)}`;

        const percentageText = document.createElement('p');
        percentageText.textContent = `Progress: ${percentage.toFixed(1)}%`;

        const progressBar = document.createElement('progress');
        progressBar.max = 100;
        progressBar.value = percentage;
        progressBar.style.width = '100%';

        const dateText = document.createElement('p');

        if (progress.target_date) {
            dateText.textContent = `Target date: ${progress.target_date.slice(0, 10)}`;
        } else {
            dateText.textContent = 'No target date set';
        }

        // Contribution form
        const contributionForm = document.createElement('form');

        const contributionInput = document.createElement('input');
        contributionInput.type = 'number';
        contributionInput.min = '0.01';
        contributionInput.step = '0.01';
        contributionInput.placeholder = 'Contribution amount';
        contributionInput.required = true;

        const contributionButton = document.createElement('button');
        contributionButton.type = 'submit';
        contributionButton.textContent = 'Add Contribution';

        const contributionMessage = document.createElement('p');

        contributionForm.append(
            contributionInput,
            contributionButton,
            contributionMessage
        );

        contributionForm.addEventListener('submit', async (event) => {
            event.preventDefault();

            const amount = Number(contributionInput.value);

            if (!Number.isFinite(amount) || amount <= 0) {
                contributionMessage.textContent = 'Enter a valid contribution amount.';
                return;
            }

            try {
                const contributionResponse = await fetch(
                    `https://finpulse-fxe5.onrender.com/api/savings/${goal.goal_id}/contributions`,
                    {
                        method: 'POST',
                        credentials: 'include',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ amount })
                    }
                );

                const contributionData = await contributionResponse.json();

                if (!contributionResponse.ok) {
                    contributionMessage.textContent =
                        contributionData.message || 'Failed to add contribution.';
                    return;
                }

                await loadSavingsGoals();

            } catch (error) {
                console.log(error);
                contributionMessage.textContent = 'Unable to connect to the server.';
            }
        });

        // Add everything to the goal card
        goalCard.append(
            heading,
            status,
            targetText,
            savedText,
            remainingText,
            percentageText,
            progressBar,
            dateText,
            contributionForm
        );

        savingsGoalsList.appendChild(goalCard);

    } catch (error) {
        console.log(error);
    }
};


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

        await loadSavingsGoals();

    } catch (error) {
        console.log(error);
        window.location.href = 'index.html';
    }
};


// Log out
logoutButton.addEventListener('click', async () => {
    try {
        await fetch('https://finpulse-fxe5.onrender.com/api/auth/logout', {
            method: 'POST',
            credentials: 'include'
        });

        window.location.href = 'index.html';

    } catch (error) {
        console.log(error);
    }
});


// Submit the savings goal form
savingsForm.addEventListener('submit', createSavingsGoal);


// Start the page
checkUserSession();
