export interface User {
  userId: string;  // Backend uses userId (UUID string)
  id?: number;     // Keep for backward compatibility
  email: string;
  username: string;
  phone?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}