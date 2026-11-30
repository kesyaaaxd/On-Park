// Single source for backend API address (configured in web/.env or GitHub Actions build env).
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
