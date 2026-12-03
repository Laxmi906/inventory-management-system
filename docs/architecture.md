# Architecture – Inventory & Stock Control System

## 1. Project Overview

The Inventory & Stock Control System is a web application designed to help a business manage its inventory across multiple locations.

The main idea behind this project is simple: every time stock comes in, goes out, or moves from one location to another, the system records that activity. Instead of manually changing the available quantity, the application calculates the current stock using the complete movement history.

The application has two types of users:

- **Manager:** Has access to inventory management, users, locations, reports, adjustments, and low-stock alerts.
- **Staff:** Can record regular stock movements, but only at the locations assigned to them.

## 2. Technologies Used

I chose the MERN-style separation of frontend and backend, but used MySQL instead of MongoDB because the project has several related entities and needs reliable transactions.

**Frontend**
- React – to build the user interface.
- Vite – for development and production builds.
- SCSS – for styling.
- Axios – to communicate with the backend.
- React Router – for page navigation.

**Backend**
- Node.js – JavaScript runtime.
- Express.js – to create API endpoints.
- Prisma ORM – to interact with the database.
- Zod – to validate incoming data.
- JWT – to authenticate users.
- bcryptjs – to securely hash passwords.
- Multer and csv-parse – to handle CSV uploads and processing.

**Database**
- MySQL – to store users, items, categories, locations, stock movements, and history records.

## 3. How the Application Works

The application is divided into three main parts.

### Frontend

The frontend is what users interact with. It contains the login page, dashboard, item management pages, location management, stock movement forms, inventory tools, and item history.

It also changes what users can see based on their role. For example, staff members do not see manager-only management options.

### Backend

The backend handles the actual business logic. It receives requests from the frontend, checks the user's identity and permissions, validates the submitted information, and performs the required database operations.

Important rules are enforced here rather than relying only on frontend restrictions.

### Database

MySQL stores all the application data. Prisma is used to read and write that data.

The database also protects important records through constraints and triggers. For example, stock movement records and item history events are protected against updates and deletion.

## 4. Request Flow: Recording a Stock Receipt

Here is what happens when a manager or staff member records a stock receipt:

1. The user logs in with their email and password.
2. The backend checks the credentials and returns a JWT token.
3. The frontend stores the login session and includes the token in later API requests.
4. The user opens the stock movement page and submits a receipt.
5. The backend verifies the token and checks whether the user is allowed to work at the selected location.
6. The submitted item, location, and quantity are validated.
7. The backend starts a database transaction and locks the relevant item record to avoid conflicting stock updates.
8. It checks that the item is active and records the receipt in the stock movement ledger.
9. The system recalculates the item's total stock and synchronizes its low-stock alert cycle.
10. The transaction is committed, and the frontend receives a success response.
11. The frontend refreshes the stock information and movement history.

This approach helps keep stock records consistent, even when multiple users are working with the same item.

## 5. Important Design Choices

One important decision was to avoid storing the current stock quantity directly in the Item table.

Instead, the application calculates stock from the movement records. A receipt increases stock, an issue decreases it, and a transfer decreases stock at the source while increasing it at the destination.

This makes it easier to understand how a particular stock balance was reached.

I also used database transactions for stock movements so that an operation either completes fully or does not happen at all.

## 6. What I Did Not Build

I focused on completing the ten required features before considering additional functionality.

The following optional features were left outside the current scope:

- Barcode scanning.
- Supplier management.
- Automatic reorder suggestions.
- Email notifications for low-stock items.
- Batch or serial number tracking.
- Printable pick lists.

These features can be added later without changing the main purpose of the application.

## 7. Deployment

The project is developed with a separate React frontend and Node.js backend, connected to a MySQL database.

The local development setup uses Vite for the frontend and Express for the backend. Deployment details and live application URLs will be recorded in `SUBMISSION.md` after hosting is completed.