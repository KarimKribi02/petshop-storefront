import axios from 'axios';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
export const BACKEND_BASE_URL = (process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000').replace(/\/$/, '');
export const CLIENT_TOKEN_KEY = 'animalmarket_client_token';
export const CLIENT_USER_KEY = 'animalmarket_client_user';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 seconds — increased to handle slow backend cold starts
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

// Attach client Bearer token automatically when logged in
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem(CLIENT_TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Interceptor for logging & graceful error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Distinguish timeout vs network vs server errors
    let message: string;
    if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
      message = 'Le serveur met trop de temps à répondre. Vérifiez que le backend Laravel est bien démarré (php artisan serve).';
    } else if (!error.response) {
      message = 'Impossible de contacter le serveur. Vérifiez votre connexion ou que le backend est lancé sur le port 8000.';
    } else {
      const validationErrors = error.response?.data?.errors;
      const firstValidationError = validationErrors
        ? Object.values(validationErrors).flat()[0]
        : null;
      message =
        (typeof firstValidationError === 'string' && firstValidationError) ||
        error.response?.data?.message ||
        error.message ||
        'Une erreur de communication est survenue.';
    }
    console.warn('[API Error]', error.config?.url, '-', message);
    return Promise.reject(new Error(message));
  }
);

/**
 * Formats image URLs whether they are absolute URLs, storage paths or base64
 */
export function getMediaUrl(path?: string | null): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const cleanBase = (process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000').replace(/\/$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  
  // If path already starts with /storage/
  if (cleanPath.startsWith('/storage/')) {
    return `${cleanBase}${cleanPath}`;
  }
  return `${cleanBase}/storage/${path.replace(/^\//, '')}`;
}

export default apiClient;
