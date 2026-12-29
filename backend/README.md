# Python backend

This folder will contain the FastAPI service. Python will be the source of truth for repayment schedules, borrower cash-flow calculations, and lender recovery and return calculations.

The optional Groq integration will turn a user request into proposed changes or explain calculated results. It will not set the financial assumptions or calculate the results. Local development will read `backend/.env`; deployment will use server-side environment variables. See the [project setup](../README.md#local-secrets) for the credential list.
