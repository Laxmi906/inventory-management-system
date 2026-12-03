# Development Plan – Inventory & Stock Control System

## 1. How I Approached the Project

I started this project from scratch, so I did not try to build every feature at the same time.

I first focused on understanding the requirements and deciding how the frontend, backend, and database would work together. After that, I divided the work into smaller modules.

My approach was to complete one feature properly, test it, and then move to the next one. This helped me avoid building a large application where many features were incomplete or difficult to debug.

## 2. Development Order

### Module 1 – Authentication and Roles

I started with login and authentication because the rest of the application depends on knowing who is using it.

I added password hashing, JWT authentication, and role-based middleware for managers and staff.

### Module 2 – Category Management

Next, I created category management so that items could use categories maintained by managers instead of free-text category names.

### Module 3 – Item Management

I implemented item creation, editing, searching, archiving, and restoring.

I also added validation for important fields such as SKU, name, category, and reorder level.

### Module 4 – Item History

After item management was working, I added the ability to record important item events and view their history.

### Module 5 – Locations and Staff Assignments

I implemented location management and the many-to-many relationship between staff and locations.

This was important before building stock movements because staff permissions depend on location assignments.

### Module 6 – Stock Movements

I added receipts, issues, transfers, and adjustments.

I also implemented stock calculations using the movement ledger and added checks to prevent negative stock.

### Module 7 – Inventory Import and Export

I added CSV item import, bulk stock receipts, row-level error reporting, and stock export.

This allows users to handle larger amounts of inventory data without entering everything manually.

### Module 8 – Dashboard and Analytics

I built the dashboard with inventory summary cards, stock by category, stock by location, low-stock information, and receipt and issue charts for the last eight weeks.

### Module 9 – Item Timeline Improvements

I improved the item timeline so that it records item creation, field changes, notes, archiving, and restoration.

I also added database triggers to prevent history events from being modified or deleted.

### Module 10 – Low-Stock Alert Cycles

Finally, I implemented low-stock alert cycles.

The system checks the total stock across all locations. Managers can dismiss alerts, and the system resolves an alert when stock rises above the reorder level. If stock becomes low again, a new alert cycle is created.

## 3. Why I Followed This Order

I followed the order because some features depend on others.

For example:

- Authentication was needed before role-based access could work.
- Categories were needed before creating properly organized items.
- Locations and staff assignments were needed before enforcing location-based movement permissions.
- The stock ledger was needed before dashboard stock calculations and low-stock alerts could be reliable.
- Item history needed to be connected to item creation and updates.

Building in this order helped me keep the application organized and made testing easier.

## 4. Time and Scope

The assignment suggested around twelve hours of work. I treated that as a guideline, but I did not maintain a reliable hour-by-hour time log, so I do not want to give an inaccurate actual-time figure.

I initially focused on completing all ten required goals rather than spending time on optional features.

I also kept documentation until the main modules were implemented so that I could describe the final design instead of documenting features that were still changing.

## 5. Testing During Development

I tested the application as each module was completed.

Some of the important checks included:

- Logging in as both manager and staff.
- Checking that staff cannot access manager-only operations.
- Creating, editing, archiving, and restoring items.
- Checking staff location restrictions.
- Recording receipts, issues, transfers, and adjustments.
- Confirming that stock cannot become negative.
- Checking CSV import results and stock export.
- Comparing dashboard information for manager and staff.
- Trying to update and delete immutable history records.
- Testing alert dismissal, recovery, and creation of a new alert cycle.

For the final low-stock test, I received four units of an item with a reorder level of three. The old alert was resolved. I then issued one unit, bringing the stock back to three, and confirmed that a new alert cycle was created.

## 6. What I Left Out

I did not implement the optional stretch features because I wanted to complete the required functionality first.

Features such as barcode scanning, supplier management, reorder suggestions, and email alerts can be considered in a future version.

## 7. Current Status

All ten required application goals have been implemented and the code has been pushed to the public GitHub repository.

The next stage is final deployment, demo-data preparation, and submission verification.
