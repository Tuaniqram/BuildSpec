# Example: React Frontend

This example shows how to use BuildSpec for a React application that may consume an existing backend API. It does not assume a specific React framework, state library or backend.

## Scenario

A team is building or maintaining a browser-based interface with routes, reusable components, forms and API-driven data.

## Initialize

From the frontend repository root:

```bash
npx buildspec@latest init .
npx buildspec doctor
```

Complete `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md` with the real product context.

## Inspect before designing

Ask the agent to identify:
- Application entry point, routing and page structure.
- Component conventions and design system.
- API client, authentication and session handling.
- Server state, local UI state and caching.
- Forms, validation and user-facing error states.
- Accessibility, responsive behavior and test strategy.
- Build tooling, environment variables and deployment target.

## Questions to resolve

- Which backend API is authoritative for each operation?
- How are authentication and token/session renewal handled?
- Which state belongs on the server and which belongs in the UI?
- What are the loading, empty, error and success states?
- What accessibility and browser support requirements apply?
- Which environment values are public build-time configuration?

## Expected artifacts

Use BuildSpec to document:
- User journeys and acceptance criteria.
- Page, route and component responsibilities.
- API contracts and error handling.
- Authentication and client-side security constraints.
- Accessibility and responsive requirements.
- Frontend test and deployment strategy.

The frontend must not be treated as the security boundary. Authorization and data validation remain enforced by the backend.
