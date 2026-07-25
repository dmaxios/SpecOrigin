# Interview Snippets — SimpleStock discovery

**Compiled by:** Sara Mendez
**Sessions:** 2026-04-25 (operations team) and 2026-04-26 (finance lead)

---

## Operations team — Marcus (warehouse lead)

> "Look, the main thing is when an item arrives I need to log the count and the supplier and the receipt date in less than 30 seconds. Right now in the spreadsheet that's like five clicks and a copy-paste. If the new tool is slower than the spreadsheet I'll just keep using the spreadsheet."

> "Also I need to be able to see whether an item is below its reorder threshold without scrolling through 200 rows. Some kind of dashboard or filtered view. Anything below threshold should be obvious."

> "And — this is a deal-breaker — if I make a typo on a receive, I need to be able to fix it within the next 24 hours without going through the finance lead. After 24 hours it's a financial record and Pat needs to approve any change."

## Operations team — Inga (junior ops)

> "I do most of the supplier admin. So when a new supplier comes on, I need to add them; when one drops off, I need to deactivate them. I shouldn't be able to delete a supplier that has any items currently assigned, that would just lose data."

> "It would be useful if the system told me 'this supplier is currently on these 14 items' before I deactivate them, just so I can plan the reassignment."

## Operations team — Bart (operations admin)

> "I need to export everything as CSV at any point — current stock, supplier list, the activity log — for our auditor."

## Finance lead — Pat

> "Read-only is fine for me, but I want to be sure the reports are accurate to the minute they're generated. None of this 'cached as of yesterday' nonsense. If I'm pulling a Monday-morning report, it reflects everything posted through Sunday 23:59."

> "I also want the CSV column order to match exactly what we send to the bookkeeper. They have an import template; if a column shifts they have to redo their mapping."

## A quick note Sara added afterward

The team didn't say this directly but I want to capture it: Marcus's 24-hour-correction rule applies to receives but **not** to ships — if you shipped wrong, that's a credit-note matter and ops can't fix it unilaterally regardless of timing. I'll mention this in the requirements review.
