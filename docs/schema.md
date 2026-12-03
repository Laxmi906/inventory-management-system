# Database Schema – Inventory & Stock Control System

## 1. Database Overview

I used MySQL for this project and Prisma ORM to manage database operations.

The database is designed around one main idea: stock should always be calculated from recorded movements. There is no manually maintained current-stock field in the Item table.

The database contains eight main application tables:

1. User
2. Location
3. UserLocation
4. Category
5. Item
6. StockMovement
7. ItemHistoryEvent
8. StockAlertCycle

Prisma also maintains its own `_prisma_migrations` table to track applied database migrations.

## 2. Tables and Their Purpose

### User

Stores the people who can log in to the application.

| Column | Type / Purpose |
|---|---|
| id | Integer, primary key |
| name | String |
| email | String, unique |
| passwordHash | String, stores the hashed password |
| role | Enum: MANAGER or STAFF |
| isActive | Boolean |
| createdAt | DateTime |
| updatedAt | DateTime |

Passwords are stored as hashes using bcryptjs, not as plain text.

### Location

Stores the different places where inventory is kept.

| Column | Type / Purpose |
|---|---|
| id | Integer, primary key |
| name | String |
| code | String, unique |
| address | String, optional |
| isActive | Boolean |
| createdAt | DateTime |
| updatedAt | DateTime |

Locations are deactivated rather than deleted when they are no longer used.

### UserLocation

Connects staff members with the locations they are allowed to work at.

| Column | Type / Purpose |
|---|---|
| userId | Integer, user reference |
| locationId | Integer, location reference |
| assignedById | Integer, manager who made the assignment |
| assignedAt | DateTime |

The combination of `userId` and `locationId` forms the composite primary key.

This table creates a many-to-many relationship between users and locations.

### Category

Stores the categories used to organize inventory items.

| Column | Type / Purpose |
|---|---|
| id | Integer, primary key |
| name | String, unique |
| createdById | Integer, user reference |
| createdAt | DateTime |

Categories are managed by managers instead of allowing users to enter a different category name for every item.

### Item

Stores the main information about each inventory item.

| Column | Type / Purpose |
|---|---|
| id | Integer, primary key |
| sku | String, unique stock-keeping unit |
| name | String |
| description | Text / optional description |
| unitOfMeasure | String |
| reorderLevel | Decimal(14,3) |
| categoryId | Integer, category reference |
| isArchived | Boolean |
| createdById | Integer, user reference |
| createdAt | DateTime |
| updatedAt | DateTime |

There is intentionally no `currentStock` or `quantity` column in this table. The current quantity is calculated from the stock movement records.

### StockMovement

This is one of the most important tables in the application. It stores every stock-related activity.

| Column | Type / Purpose |
|---|---|
| id | Integer, primary key |
| itemId | Integer, item reference |
| movementType | Enum: RECEIPT, ISSUE, TRANSFER, ADJUSTMENT |
| quantity | Decimal(14,3), positive quantity |
| locationId | Integer, optional location reference |
| sourceLocationId | Integer, optional transfer source |
| destinationLocationId | Integer, optional transfer destination |
| adjustmentDirection | Enum: INCREASE or DECREASE, optional |
| reason | String, optional except for adjustments |
| recordedById | Integer, user reference |
| createdAt | DateTime |

The fields used depend on the movement type.

- A receipt increases stock at one location.
- An issue decreases stock at one location.
- A transfer records both the source and destination.
- An adjustment records whether stock is being increased or decreased and requires a reason.

### ItemHistoryEvent

Stores the item's timeline, including creation, changes, notes, archiving, and restoration.

| Column | Type / Purpose |
|---|---|
| id | Integer, primary key |
| itemId | Integer, item reference |
| eventType | Enum describing the history event |
| fieldName | String, optional |
| oldValue | Text, optional |
| newValue | Text, optional |
| note | Text, optional |
| actorId | Integer, user who performed the action |
| createdAt | DateTime |

This table helps answer questions such as who changed an item's reorder level and what its previous value was.

### StockAlertCycle

Stores each low-stock alert cycle for an item.

| Column | Type / Purpose |
|---|---|
| id | Integer, primary key |
| itemId | Integer, item reference |
| triggeredAt | DateTime |
| dismissedAt | DateTime, optional |
| dismissedById | Integer, optional user reference |
| resolvedAt | DateTime, optional |

A cycle starts when the total stock of an item reaches or falls below its reorder level.

A manager can dismiss the alert. If stock rises above the reorder level, the cycle is resolved. If stock later becomes low again, a new cycle is created.

## 3. Relationships Between Tables

The main relationships are:

- One user can record many stock movements.
- One user can create many items and categories.
- One user can create many item history events.
- One category can contain many items.
- One item can have many stock movements.
- One item can have many history events.
- One item can have many alert cycles over time.
- One location can have many stock movements.
- Users and locations have a many-to-many relationship through UserLocation.
- A user can dismiss many alert cycles.

The stock movement table references locations for normal movements and separately references source and destination locations for transfers.

## 4. Database Constraints and Application Validation

I used both database-level protection and backend validation.

**Database-level protection includes:**

- Unique email, SKU, category name, and location code.
- Foreign keys to prevent invalid references.
- Positive movement quantities.
- Checks for valid movement types and their required fields.
- A transfer cannot use the same source and destination.
- Adjustments must have a valid direction and reason.
- Stock movement records cannot be updated or deleted.
- Item history events cannot be updated or deleted.

Some of these rules are implemented through custom SQL migrations because Prisma schema declarations alone do not express every MySQL constraint.

**Application-level protection includes:**

- Password and login validation.
- Manager and staff role checks.
- Staff location assignment checks.
- Preventing movements for archived items.
- Checking available stock before an issue or transfer.
- Making transfers atomic.
- Validating CSV rows and returning individual errors.
- Creating and resolving alert cycles.

## 5. Why I Used an Append-Only Ledger

I did not want the application to simply store a number and allow someone to overwrite it whenever the stock count changed.

For example, if an item has 10 units and 3 units are issued, the application records an issue of 3. The balance becomes 7 because it is calculated from the records.

This gives the business a history of what happened instead of only showing the final number.

## 6. Denormalization

I have tried to keep the main inventory data normalized.

For example, category names are stored in the Category table and referenced from Item through `categoryId`. User and location assignments are stored in their own linking table.

The current stock balance is calculated when needed rather than copied into the Item table.

Some readable values, such as old and new category names, are stored in the history event. This is intentional: an audit record should still make sense even if the category name changes later.

## 7. What Could Become a Problem at 100x the Data?

The first area I would review is stock calculation. As the number of stock movements increases, repeatedly calculating balances from the entire ledger can become expensive.

I would consider adding carefully maintained stock-balance summaries or snapshots, while keeping the original movement ledger as the source of truth.

I would also review database indexes, pagination queries, dashboard aggregation queries, and CSV processing.

For larger imports, processing data in controlled batches would help avoid loading too much information into memory at once.

The current design prioritizes correctness and traceability for the expected size of this assignment.
