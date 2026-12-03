# Submission

## Links

- **GitHub repository:** https://github.com/Laxmi906/inventory-management-system
- **Live application:** https://inventory-management-system-inky-theta.vercel.app
- **Backend API:** https://inventory-stock-control-api.onrender.com

## Notes for the reviewer

The application is deployed and ready to use. The frontend is hosted on Vercel, while the backend is hosted on Render.

Please note that the backend uses Render's free tier, so it may go to sleep after a period of inactivity. If you open the application after it has been idle, the first request may take up to a minute while the server starts.

You can use the demo credentials below to explore the application.

## Demo credentials

| Role | Email | Password |
|------|-------|----------|
| Manager | manager@inventory.com | Manager@123 |
| Staff | staff@inventory.com | Staff@123 |

## Stack

| Layer | What you used | Why |
|-------|---------------|-----|
| Frontend | React, Vite, SCSS, React Router, Axios | I used React to build a component-based interface, Vite for a faster development experience, and SCSS to keep the styling organized. |
| Backend | Node.js, Express.js, JWT, bcryptjs, Zod, Multer, csv-parse | Express handles the API and business logic. JWT and bcryptjs handle authentication, Zod validates input, and the CSV libraries support bulk import and export. |
| Database | MySQL, Prisma ORM, MariaDB adapter | MySQL stores the application data, while Prisma makes database queries and transactions easier to manage. |
| Hosting | Vercel, Render, Enzonic | Vercel hosts the frontend, Render runs the backend, and Enzonic provides the cloud MySQL database. |

## Goal checklist

| # | Goal | Status | Notes |
|---|------|--------|-------|
| 1 | Users and roles | Done | Implemented manager and staff accounts with login, role-based permissions, and server-side access checks. |
| 2 | Item management | Done | Managers can create, update, archive, and restore items. Categories and reorder levels are also supported. |
| 3 | Stock movements | Done | Implemented receipts, issues, transfers, and adjustments, with movement history for each item. |
| 4 | Stock ledger | Done | Stock is calculated from the movement ledger instead of being stored as a manually updated quantity. Movement records are protected from updates and deletion. |
| 5 | Staff location assignments | Done | Managers can assign staff to locations. Staff members can perform permitted stock operations only at their assigned locations. |
| 6 | Item listing and filters | Done | Added search, filters, sorting, and server-side pagination to make item records easier to manage. |
| 7 | CSV operations | Done | Implemented CSV item import, bulk receipt entry, row-level import results, and current-stock export. |
| 8 | Dashboard and analytics | Done | Added dashboard summaries, stock breakdowns, low-stock information, and receipt/issue charts for the last eight weeks. |
| 9 | Item timeline | Done | Added an item history timeline for creation, important field changes, archive/restore actions, and staff notes. |
| 10 | Low-stock alert cycles | Partial | Alert cycles are implemented, including dismissal and resolution when stock rises above the reorder level. The low-stock count badge in the navigation is not implemented yet. |

## How much time did you actually spend?

I spent approximately **20 hours** working on this project. I started by setting up the application and database, then built the backend modules and frontend screens step by step. I also spent time testing the main workflows, fixing issues, preparing the documentation, and deploying the application.

## What would you do next, with another 12 hours?

With another 12 hours, I would focus on improving the parts that could make the application more complete and reliable:

- Add the low-stock count badge to the navigation.
- Write automated tests for important API routes, role permissions, stock calculations, and alert cycles.
- Test edge cases more thoroughly, especially during simultaneous stock operations and CSV imports.
- Improve error messages and form validation so the application is easier to use.
- Make some further UI improvements based on feedback and testing.

## What are you least happy with in this codebase, and why?

The part I would most like to improve is the automated test coverage. I manually tested the major workflows, including manager and staff permissions, stock movements, CSV operations, and low-stock alert cycles. However, I haven't yet built a comprehensive automated test suite.

I would also like to improve a few smaller usability details, such as the missing low-stock navigation badge. Overall, the project helped me understand how different parts of a full-stack application work together, especially authentication, database transactions, stock tracking, and deployment.