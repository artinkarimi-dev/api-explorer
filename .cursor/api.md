# API Rules

Axios is the only HTTP client.

Never call axios directly inside components.

Create services.

Components use hooks.

Hooks use services.

Handle errors globally.

Use interceptors.

Store tokens inside HttpOnly Cookies.

Use React Query for all server state.