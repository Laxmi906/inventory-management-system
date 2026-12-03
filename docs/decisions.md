# Technical Decisions – Inventory & Stock Control System

While building this project, I had to make several decisions about how the application should work. I tried to choose approaches that would keep the system understandable, reliable, and easy to extend.

## 1. MySQL Instead of MongoDB

**What I chose:** MySQL with Prisma ORM.

**What I considered:** A document database such as MongoDB.

**Why:** The application has clear relationships between users, locations, items, categories, and stock movements. It also needs transactions for operations such as stock transfers. A relational database was a natural fit for these requirements.

## 2. React Frontend and Express Backend

**What I chose:** A separate React frontend and Node.js/Express backend.

**What I considered:** Keeping the entire application in one tightly coupled structure.

**Why:** Separating the frontend and backend makes responsibilities clearer. React handles the user interface, while Express handles authentication, validation, permissions, and business rules.

It also makes it easier to deploy and maintain the two parts independently.

## 3. JWT Authentication and bcryptjs

**What I chose:** JWT for authentication and bcryptjs for password hashing.

**What I considered:** Storing user passwords directly or relying only on frontend login checks.

**Why:** Passwords should never be stored as plain text. JWT allows the backend to identify authenticated users, while role middleware checks whether they are allowed to perform a particular action.

I also made sure that important permissions are checked on the server, not only by hiding buttons in the interface.

## 4. Stock Ledger Instead of a Direct Stock Quantity Field

**What I chose:** Calculate stock from the stock movement records.

**What I rejected:** Storing a current quantity directly in the Item table and changing it after every movement.

**Why:** A manually updated number does not explain how the stock balance was reached. With a ledger, every receipt, issue, transfer, and adjustment remains recorded.

This makes the system easier to audit and helps prevent unexplained stock changes.

## 5. Database Transactions for Stock Movements

**What I chose:** Use database transactions and lock the relevant item record while processing a stock movement.

**What I rejected:** Performing stock checks and database writes as unrelated operations.

**Why:** Two users might try to issue stock from the same item at nearly the same time. Without proper locking, both operations could pass an outdated stock check.

Transactions help ensure that the stock check and movement creation happen together. Transfers are also handled as one operation so that stock is not removed from one location without being added to the other.

## 6. Many-to-Many Relationship for Staff and Locations

**What I chose:** A separate UserLocation table.

**What I rejected:** Storing only one location ID against each staff member.

**Why:** A staff member may work at multiple locations, and a location may have multiple staff members. A linking table represents this relationship properly and allows managers to change assignments without changing the main user or location records.

## 7. Archive Instead of Deleting Important Records

**What I chose:** Archive items and deactivate locations or users where appropriate.

**What I rejected:** Permanently deleting records that may already be connected to stock movements or history.

**Why:** Historical records should remain available. If an item is no longer used, it should not appear in normal active inventory operations, but its past movements and history should still be accessible.

## 8. Separate Item History and Stock Movement Records

**What I chose:** Keep stock movements in StockMovement and item changes in ItemHistoryEvent.

**What I rejected:** Combining every kind of event into one general-purpose history table.

**Why:** A stock receipt and a change to an item's name are different business events. Keeping them separate makes the database easier to understand and allows each type of record to have its own validation and protection.

## 9. Refinement: Readable Values in Item History

**What changed:** During the timeline implementation, I refined how category changes are stored in history.

Initially, category changes could be represented using the category ID. During implementation and testing, I changed the history event to store readable category names for the old and new values.

**Why:** A person reviewing an item's timeline should not have to look up category IDs to understand what changed. Storing the names makes the audit history easier to read and preserves what the category was called at the time of the change.

This was a useful reminder that audit records should be designed for people who need to investigate past activity, not only for database relationships.

## 10. Low-Stock Alerts as Separate Cycles

**What I chose:** A separate StockAlertCycle table.

**What I rejected:** Creating a new alert every time the dashboard is opened while an item remains below its reorder level.

**Why:** A low-stock alert has a lifecycle. It can be active, dismissed, or resolved. Once dismissed, it should not keep appearing during the same low-stock period.

When stock rises above the reorder level, the old cycle is resolved. If stock later becomes low again, the system creates a new cycle. This keeps the alert history meaningful and avoids duplicate alerts.

## 11. What I Would Improve Next

If I continue developing this application, I would consider:

- Adding automated integration tests for important API workflows.
- Improving performance for stock calculations with a much larger ledger.
- Adding more detailed monitoring and error logging.
- Adding supplier information and reorder suggestions.
- Improving the alert experience with a dedicated notification count and optional email notifications.

I would keep the append-only stock ledger and history approach even if the application grows, because traceability is one of the most important parts of an inventory system.