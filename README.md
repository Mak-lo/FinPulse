# FinPulse – Personal Finance & Savings Tracker



FinPulse is a personal finance management application designed to help users monitor their income and expenses, manage budgets and work towards their savings goals through a centralised dashboard.

## Key Features

- **User Authentication:** Secure user registration, login and logout.
- **Income & Expense Tracking:** Record, edit, delete and manage financial transactions.
- **Transaction Categories:** Organise transactions using predefined and custom categories.
- **Budget Management:** Create budgets and monitor spending against allocated limits.
- **Savings Goals:** Set financial targets and track savings contributions and progress.
- **Financial Dashboard:** View income, expenses, balances and financial summaries.
- **Data Visualisation:** Use charts to understand spending patterns and financial activity.
- **Receipt Scanning:** Extract transaction details from uploaded receipts using OCR technology.

## Technologies & Tools

| Area | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Authentication | Express Sessions, bcrypt |
| Database Access | Node-postgres (pg) |
| Receipt Processing | Optical Character Recognition (OCR) |
| Version Control | Git, GitHub |

## Getting Started

### Prerequisites

- Node.js and npm
- PostgreSQL
- Git
- Visual Studio Code (recommended)

### Installation

**1. Clone the repository**

```bash
git clone YOUR_REPOSITORY_URL
cd FinPulse
```

**2. Install backend dependencies**

```bash
cd backend
npm install
```

**3. Configure environment variables**

Create a `.env` file inside the backend directory using `.env.example` as a reference.

Configure your database credentials and session secret.

**4. Set up the database**

Create a PostgreSQL database and configure the required FinPulse tables.

**5. Start the backend**

```bash
npm start
```

**6. Run the frontend**

Open the frontend using a local development server, such as the Live Server extension in Visual Studio Code.

## Security

- Passwords are hashed using bcrypt before storage.
- Database credentials and session secrets are managed through environment variables.
- Sensitive environment files are excluded from version control.
- User sessions are managed through Express Session.

## Project Screenshots

<img width="1715" height="757" alt="image" src="https://github.com/user-attachments/assets/204675b2-ffbb-448a-9058-bc94e768a83e" />
<img width="1827" height="870" alt="image" src="https://github.com/user-attachments/assets/08beb333-ccf1-42bc-b1a9-be126f4190e4" />
<img width="1560" height="821" alt="image" src="https://github.com/user-attachments/assets/92effc4b-f3b5-4626-aaef-e7e80069482f" />
<img width="1552" height="527" alt="image" src="https://github.com/user-attachments/assets/658cbe75-f502-4bb6-9267-32338c68437a" />
<img width="1847" height="742" alt="image" src="https://github.com/user-attachments/assets/dc0ec0c5-40aa-429f-8c0d-36e87540ea5b" />


## Deployment

Deployment information and the live application link will be provided once deployment is complete.

## Author

A personal software development project to explore full-stack web development and practical personal finance management.
**GitHub:** [Mak-lo](https://github.com/Mak-lo)
