import { createAuthStore } from './authStore';
import { platform } from './platform';

export const useAuthStore = createAuthStore(platform);
