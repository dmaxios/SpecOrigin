# SimpleStock — Stakeholder Brief

**Prepared by:** Sara Mendez, Operations Lead, Halberd Trading Co.
**Date:** 2026-04-21

## What we're trying to build

A simple inventory management tool that helps our small operations team keep track of what's in our warehouse and what we owe to suppliers. We have about 200 SKUs across 12 suppliers and we're currently managing this in a shared spreadsheet that breaks more often than it should.

The new tool should be **user-friendly** — our team isn't technical, and we don't have the budget for a full-time admin to maintain it. It needs to be **fast enough** for daily use and reliable.

## Core needs

We need to be able to add new items to the inventory when they arrive from a supplier, and remove them when they ship out to customers or get written off. We need to see at a glance how much of each item we currently have. The team also needs to generate weekly reports for the finance department — these reports list current stock levels, items received this week, and items shipped out this week, broken down by supplier.

Suppliers need to be assigned to items. An item can only have one primary supplier at a time, but we sometimes switch suppliers, so the history of supplier assignments should be retained. When generating the supplier-breakdown report, we want to see the *current* assignments, not historical.

## Who uses it

Our operations team — three people, all permanent staff. Our finance lead also needs read-only access for reporting purposes. We don't want suppliers themselves having logins; that's a future concern.

## Non-functional bits

It should be quick — under 2 seconds to load any screen, ideally. We have at most 5 users at a time. The system needs to handle a typical week of activity (about 300 receive events and 200 ship events) without falling over.

## Reporting

Reports get generated as CSV files exported to a network share. The finance lead needs them by 10am every Monday for the prior week. The CSV format should follow the same columns we use today (we'll provide the template separately).

## Out of scope

- Invoicing and payment tracking (we have a separate system for that).
- Customer-facing portal.
- Multi-warehouse — we have one warehouse.
- Mobile apps — desktop browser is fine.

## Notes from a side conversation with IT

- The system will host EU customer data in some report fields, so we need to think about GDPR.
- Single sign-on through our existing Microsoft 365 tenant is preferred; we don't want a separate password.
- IT has a hard policy against storing credentials in client-side code.
