# AI Prompts – Inventory & Stock Control System

The following are the significant prompts used during development, arranged in the order of the work and grouped by their purpose.

## 1. Understanding the Project Requirements

### Prompt

"Explain the Inventory and Stock Control assignment in simple language. Break down all ten required goals, explain what each one means, identify the important technical requirements, and suggest an implementation order."

### What you got

A breakdown of the ten goals, their technical requirements, and a suggested order for implementing the modules.

### What you corrected

I reviewed the suggestions against the actual assignment requirements and kept the implementation focused on the required features rather than adding unnecessary features.

## 2. Database and Backend Setup

### Prompt

"Help me set up the inventory application using React, Express, MySQL, and Prisma. Explain the database relationships and project structure."

### What you got

Guidance on setting up the backend, connecting MySQL through Prisma, defining database models, and organizing the project structure.

### What you corrected

I adjusted the setup to match the installed Prisma version and its configuration requirements, then verified the database connection and migrations locally.

## 3. Stock Calculation and Transaction Handling

### Prompt

"Explain how to maintain an append-only stock movement ledger for receipts, issues, transfers, and adjustments. How can database transactions prevent negative stock and keep transfers consistent?"

### What you got

An explanation of calculating stock from movement records and using database transactions to keep stock operations consistent.

### What you corrected

The initial approach needed stronger protection against simultaneous stock operations. I added row locking before checking available stock and ensured that both sides of a transfer are completed within the same transaction.

## 4. Database Integrity and Item History

### Prompt

"Explain how database constraints and triggers can protect stock movement records and item history events from updates and deletion. Also explain how to maintain readable old and new values in an item timeline."

### What you got

Guidance on database constraints, immutable records, and storing item changes with their previous and updated values.

### What you corrected

Application-level restrictions alone were not enough to guarantee immutability. I added database triggers to prevent updates and deletions of item history events. I also adjusted category history values to display readable category names instead of internal IDs.

## 5. Low-Stock Alert Cycles

### Prompt

"Explain how to manage low-stock alert cycles when stock is calculated across multiple locations. A dismissed alert should remain dismissed until stock recovers above the reorder level, and a new alert should appear if stock becomes low again."

### What you got

An explanation of how alerts should be created, dismissed, resolved, and recreated when stock falls below the threshold again.

### What you corrected

I made sure that dismissing an alert does not immediately create another alert while stock remains low. A cycle is resolved only after stock rises above the reorder level, and a new cycle is created if stock becomes low again.

## 6. Debugging and Verification

### Prompt

"Help me understand this error, identify its likely cause, and suggest how I can verify the correction without affecting existing project data."

### What you got

Troubleshooting guidance for issues involving Prisma migrations, API responses, validation, and frontend builds.

### What you corrected

I did not assume every suggested fix was correct. For example, an initial database migration attempt failed because of a formatting issue in the SQL migration file. I checked the migration status, corrected the file, resolved the failed migration appropriately, and successfully applied it. I also verified important changes by testing API endpoints, checking database records, and building the frontend.
